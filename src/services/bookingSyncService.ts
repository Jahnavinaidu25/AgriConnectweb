import { auth } from '../lib/firebase';
import {
  AppNotification,
  Booking,
  BookingStatus,
  PriceUnit,
  ServiceBookingDetails,
  ServiceBookingType,
  ServiceListing,
} from '../types/marketplace';

// In-memory phone session token (never stored in localStorage/sessionStorage)
let inMemoryPhoneToken: string | null = null;
let inMemoryPhoneUid: string | null = null;
let lastPhoneSessionParams: {
  phone: string;
  role?: 'farmer' | 'provider';
  displayName?: string;
} | null = null;

export function clearPhoneApiSession(): void {
  inMemoryPhoneToken = null;
  inMemoryPhoneUid = null;
  lastPhoneSessionParams = null;
}

export async function ensurePhoneApiSession(params: {
  phone: string;
  role?: 'farmer' | 'provider';
  displayName?: string;
  mode?: 'login' | 'register' | 'register_check' | 'sync';
}): Promise<{ token: string; uid: string; role?: 'farmer' | 'provider'; needsOnboarding?: boolean } | null> {
  const cleanDigits = params.phone.replace(/\D/g, '');
  if (cleanDigits.length < 10) return null;

  const payload = {
    phone: params.phone,
    role: params.role ?? 'farmer',
    displayName: params.displayName ?? '',
    mode: params.mode ?? 'sync',
  };

  const res = await fetch('/api/auth/phone-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errMsg = await parseErrorMessage(res, 'Unable to initialize phone session.');
    throw new Error(errMsg);
  }
  const data = (await res.json()) as {
    token?: string;
    uid: string;
    role?: 'farmer' | 'provider';
    needsOnboarding?: boolean;
  };
  if (data.token) {
    lastPhoneSessionParams = {
      phone: params.phone,
      role: data.role ?? params.role ?? 'farmer',
      displayName: params.displayName ?? '',
    };
    inMemoryPhoneToken = data.token;
    inMemoryPhoneUid = data.uid;
  }
  return {
    token: data.token ?? '',
    uid: data.uid,
    role: data.role,
    needsOnboarding: data.needsOnboarding,
  };
}

async function resolveBearerToken(forceRefresh = false): Promise<string | null> {
  if (inMemoryPhoneToken && !forceRefresh && !auth.currentUser) {
    return inMemoryPhoneToken;
  }
  await auth.authStateReady();
  const fbUser = auth.currentUser;
  if (fbUser) {
    return fbUser.getIdToken(forceRefresh);
  }
  if ((forceRefresh || !inMemoryPhoneToken) && lastPhoneSessionParams) {
    try {
      const refreshed = await ensurePhoneApiSession(lastPhoneSessionParams);
      if (refreshed?.token) return refreshed.token;
    } catch {
      // fall through to existing token or null
    }
  }
  return inMemoryPhoneToken;
}

async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  let token = await resolveBearerToken(false);
  if (!token) {
    throw new Error('Authentication required for booking sync.');
  }
  const sendWithToken = (bearer: string) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${bearer}`);
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, { ...init, headers });
  };

  let res = await sendWithToken(token);
  if (res.status === 401) {
    const refreshed = await resolveBearerToken(true);
    if (refreshed && refreshed !== token) {
      token = refreshed;
      res = await sendWithToken(token);
    }
  }
  if (res.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return sendWithToken(token);
  }
  return res;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

export async function syncActorProfileToBackend(params: {
  email?: string;
  phone?: string;
  providerPhone?: string;
  role?: string;
  displayName?: string;
  mode?: 'register' | 'sync';
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const token = await resolveBearerToken();
    if (!token) return { ok: true };
    const res = await fetch('/api/auth/sync-profile', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    });
    if (!res.ok && res.status !== 503) {
      const msg = await parseErrorMessage(res, 'Unable to sync profile.');
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

export async function fetchSyncedBookingsAndNotifications(): Promise<{
  farmerBookings: Booking[];
  providerBookings: Booking[];
  notifications: AppNotification[];
}> {
  const res = await apiFetch('/api/bookings');
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to load bookings.'));
  }
  return (await res.json()) as {
    farmerBookings: Booking[];
    providerBookings: Booking[];
    notifications: AppNotification[];
  };
}

export async function createSyncedBooking(params: {
  id?: string;
  service: ServiceListing;
  farmerName: string;
  farmerPhone: string;
  farmerLat?: number;
  farmerLng?: number;
  locationPermissionGranted?: boolean;
  serviceType?: ServiceBookingType;
  serviceDetails?: ServiceBookingDetails;
  scheduledDate: string;
  scheduledTime: string;
  serviceLocation: string;
  quantity: number;
  selectedPriceUnit?: PriceUnit;
  selectedUnitPrice?: number;
  notes: string;
  payNowTestMode: boolean;
  providerPhone?: string;
}): Promise<{ booking: Booking; farmerNotification: AppNotification | null }> {
  const unitPrice = Math.max(0, Number(params.selectedUnitPrice ?? params.service.price) || 0);
  const priceUnit = params.selectedPriceUnit ?? params.service.priceUnit;
  const equipmentDetails =
    params.service.equipmentDetails ||
    [params.service.brand, params.service.horsepower ? `${params.service.horsepower} HP` : '']
      .filter(Boolean)
      .join(' · ');

  const res = await apiFetch('/api/bookings', {
    method: 'POST',
    body: JSON.stringify({
      ...(params.id ? { id: params.id } : {}),
      serviceId: params.service.id,
      serviceTitle: params.service.title,
      categoryName: params.service.categoryName,
      serviceType: params.serviceType,
      serviceDetails: params.serviceDetails,
      equipmentDetails,
      farmerName: params.farmerName,
      farmerPhone: params.farmerPhone,
      farmerLat: params.farmerLat,
      farmerLng: params.farmerLng,
      locationPermissionGranted: params.locationPermissionGranted,
      providerId: params.service.providerId,
      providerName: params.service.providerName,
      providerPhone: params.providerPhone,
      scheduledDate: params.scheduledDate,
      scheduledTime: params.scheduledTime,
      serviceLocation: params.serviceLocation,
      quantity: params.quantity,
      priceUnit,
      unitPrice,
      notes: params.notes,
      payNowTestMode: params.payNowTestMode,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to submit booking.'));
  }
  return (await res.json()) as { booking: Booking; farmerNotification: AppNotification | null };
}

export async function updateSyncedBookingStatus(params: {
  bookingId: string;
  nextStatus: BookingStatus;
  rejectionReason?: string;
  providerPhone?: string;
  providerPhotoUrl?: string;
}): Promise<{ booking: Booking; notification: AppNotification | null }> {
  const res = await apiFetch(`/api/bookings/${encodeURIComponent(params.bookingId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({
      nextStatus: params.nextStatus,
      rejectionReason: params.rejectionReason,
      providerPhone: params.providerPhone,
      providerPhotoUrl: params.providerPhotoUrl,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update booking status.'));
  }
  return (await res.json()) as { booking: Booking; notification: AppNotification | null };
}

export async function markSyncedBookingReviewed(bookingId: string): Promise<Booking> {
  const res = await apiFetch(`/api/bookings/${encodeURIComponent(bookingId)}/review`, {
    method: 'PATCH',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update booking review state.'));
  }
  const data = (await res.json()) as { booking: Booking };
  return data.booking;
}

export async function clearSyncedBookings(): Promise<void> {
  const res = await apiFetch('/api/bookings', { method: 'DELETE' });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to clear bookings.'));
  }
}

export async function markSyncedNotificationRead(notificationId: string): Promise<void> {
  const res = await apiFetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'PATCH',
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to mark notification read.'));
  }
}

export async function fetchSyncedServices(): Promise<ServiceListing[]> {
  let res = await fetch('/api/services');
  if (res.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    res = await fetch('/api/services');
  }
  if (!res.ok) return [];
  const data = (await res.json()) as { services?: ServiceListing[] };
  return data.services ?? [];
}

export async function fetchMySyncedServices(): Promise<ServiceListing[]> {
  const res = await apiFetch('/api/services/mine');
  if (!res.ok) return [];
  const data = (await res.json()) as { services?: ServiceListing[] };
  return data.services ?? [];
}

export async function upsertSyncedService(
  service: Partial<ServiceListing> & { providerPhone?: string },
): Promise<ServiceListing> {
  const res = await apiFetch('/api/services', {
    method: 'POST',
    body: JSON.stringify(service),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to save service.'));
  }
  const data = (await res.json()) as { service: ServiceListing };
  return data.service;
}

export async function updateSyncedServiceFlags(
  serviceId: string,
  patch: { isAvailable?: boolean; isDisabled?: boolean },
): Promise<ServiceListing | null> {
  const res = await apiFetch(`/api/services/${encodeURIComponent(serviceId)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to update service.'));
  }
  const data = (await res.json()) as { service: ServiceListing };
  return data.service;
}

export async function deleteSyncedService(serviceId: string): Promise<void> {
  const res = await apiFetch(`/api/services/${encodeURIComponent(serviceId)}`, {
    method: 'DELETE',
  });
  if (res.status === 404) return;
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, 'Failed to delete service.'));
  }
}

export interface BookingSyncEvent {
  type: 'booking_created' | 'booking_updated' | 'bookings_cleared';
  booking?: Booking;
  notification?: AppNotification;
}

export function subscribeToBookingSyncStream(handlers: {
  onBookingEvent: (event: BookingSyncEvent) => void;
  onServiceEvent?: () => void;
  onReconnect?: () => void;
}): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let reconnectTimer: number | null = null;
  let hasConnectedOnce = false;

  let forceRefreshNext = false;

  const connect = async () => {
    if (stopped) return;
    const token = await resolveBearerToken(forceRefreshNext);
    forceRefreshNext = false;
    if (!token) {
      if (!stopped) {
        reconnectTimer = window.setTimeout(() => {
          void connect();
        }, 2000);
      }
      return;
    }

    controller = new AbortController();
    try {
      const response = await fetch('/api/bookings/stream', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
      });

      if (response.status === 401) {
        forceRefreshNext = true;
        throw new Error('SSE stream returned 401');
      }

      if (!response.ok || !response.body) {
        throw new Error(`SSE stream returned ${response.status}`);
      }

      if (hasConnectedOnce) {
        handlers.onReconnect?.();
      }
      hasConnectedOnce = true;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const chunk = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);

          let eventName = 'message';
          const dataLines: string[] = [];
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event:')) {
              eventName = line.slice('event:'.length).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice('data:'.length).trim());
            }
          }

          const rawData = dataLines.join('\n');
          if (rawData) {
            if (eventName === 'booking_sync') {
              try {
                const parsed = JSON.parse(rawData) as BookingSyncEvent;
                handlers.onBookingEvent(parsed);
              } catch {
                // ignore malformed chunk
              }
            } else if (eventName === 'service_sync') {
              handlers.onServiceEvent?.();
            }
          }

          boundary = buffer.indexOf('\n\n');
        }
      }
    } catch {
      // reconnect below if not stopped
    }

    if (!stopped) {
      reconnectTimer = window.setTimeout(() => {
        void connect();
      }, 2000);
    }
  };

  void connect();

  return () => {
    stopped = true;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
    }
    controller?.abort();
  };
}

export function getInMemoryPhoneUid(): string | null {
  return inMemoryPhoneUid;
}
