import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  canActorAccessProviderBooking,
  clearActorBookingsInDb,
  createBookingInDb,
  deleteServiceInDb,
  getActorBookingsAndNotifications,
  isTransientDbUnavailableError,
  listActiveServicesFromDb,
  listProviderServicesFromDb,
  markBookingReviewedInDb,
  markNotificationReadInDb,
  updateBookingStatusInDb,
  updateServiceFlagsInDb,
  upsertServiceInDb,
  upsertUserRecord,
} from './src/db/bookings.ts';
import {
  type AuthActor,
  type AuthRequest,
  normalizePhoneDigits,
  requireAuth,
  signPhoneSessionToken,
} from './src/middleware/auth.ts';
import type { AppNotification, Booking, BookingStatus } from './src/types/marketplace.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface SseClient {
  id: string;
  actor: AuthActor;
  res: express.Response;
}

const sseClients = new Map<string, SseClient>();

function writeSseEvent(res: express.Response, eventName: string, payload: unknown): void {
  res.write(`event: ${eventName}\n`);
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function broadcastBookingSync(params: {
  type: 'booking_created' | 'booking_updated' | 'bookings_cleared';
  booking?: Booking;
  rawProviderId?: string;
  farmerNotification?: AppNotification | null;
  providerNotification?: AppNotification | null;
  actorUid?: string;
}): void {
  for (const [clientId, client] of sseClients.entries()) {
    try {
      if (params.type === 'bookings_cleared') {
        if (client.actor.uid === params.actorUid) {
          writeSseEvent(client.res, 'booking_sync', { type: 'bookings_cleared' });
        }
        continue;
      }

      if (!params.booking) continue;
      const isFarmer = client.actor.uid === params.booking.farmerId;
      const isProvider = canActorAccessProviderBooking(client.actor, {
        ...params.booking,
        rawProviderId: params.rawProviderId,
      });

      if (!isFarmer && !isProvider) continue;

      let notification: AppNotification | null = null;
      if (isProvider && params.providerNotification) {
        notification = params.providerNotification;
      } else if (isFarmer && params.farmerNotification) {
        notification = params.farmerNotification;
      }

      writeSseEvent(client.res, 'booking_sync', {
        type: params.type,
        booking: params.booking,
        ...(notification ? { notification } : {}),
      });
    } catch {
      sseClients.delete(clientId);
    }
  }
}

function broadcastServiceSync(type: 'service_saved' | 'service_updated' | 'service_deleted'): void {
  for (const [clientId, client] of sseClients.entries()) {
    try {
      writeSseEvent(client.res, 'service_sync', { type });
    } catch {
      sseClients.delete(clientId);
    }
  }
}

function mapActionErrorStatus(message: string): number {
  if (message.startsWith('NotFound:')) return 404;
  if (message.startsWith('Forbidden:')) return 403;
  if (message.startsWith('Conflict:')) return 409;
  if (message.startsWith('BadRequest:')) return 400;
  return 500;
}

const VALID_BOOKING_STATUSES = new Set<BookingStatus>([
  'accepted',
  'rejected',
  'active',
  'completed',
  'cancelled',
]);

interface ReverseGeocodeResult {
  formattedAddress: string;
  village: string;
  taluk: string;
  district: string;
  state: string;
  pincode: string;
  landmark: string;
  source: 'google' | 'osm';
}

function pickGoogleComponent(
  components: Array<{ long_name?: string; short_name?: string; types?: string[] }>,
  typesToMatch: string[],
): string {
  for (const targetType of typesToMatch) {
    const match = components.find((c) => Array.isArray(c.types) && c.types.includes(targetType));
    if (match?.long_name) return match.long_name.trim();
  }
  return '';
}

function cleanDistrictSuffix(raw: string): string {
  return raw
    .replace(/\s+(district|taluk|taluka|tehsil|subdivision)$/i, '')
    .trim();
}

async function reverseGeocodeServerSide(lat: number, lng: number): Promise<ReverseGeocodeResult> {
  const googleKey =
    (process.env['GOOGLE_MAPS_API_KEY'] || process.env['VITE_GOOGLE_MAPS_API_KEY'] || '').trim();

  if (googleKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
        String(lat),
      )},${encodeURIComponent(String(lng))}&language=en&key=${encodeURIComponent(googleKey)}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const json = (await res.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            address_components?: Array<{ long_name?: string; short_name?: string; types?: string[] }>;
          }>;
        };

        if (json.status === 'OK' && Array.isArray(json.results) && json.results.length > 0) {
          const primary = json.results[0];
          const comps = primary.address_components ?? [];
          const village = pickGoogleComponent(comps, [
            'sublocality_level_2',
            'sublocality_level_1',
            'sublocality',
            'locality',
            'administrative_area_level_4',
          ]);
          const taluk = cleanDistrictSuffix(
            pickGoogleComponent(comps, ['administrative_area_level_3', 'locality']),
          );
          const district = cleanDistrictSuffix(
            pickGoogleComponent(comps, ['administrative_area_level_2']),
          );
          const state = pickGoogleComponent(comps, ['administrative_area_level_1']);
          const pincode = pickGoogleComponent(comps, ['postal_code']);
          const landmark = pickGoogleComponent(comps, [
            'premise',
            'route',
            'neighborhood',
            'sublocality_level_3',
            'point_of_interest',
          ]);

          return {
            formattedAddress: String(primary.formatted_address || '').trim(),
            village: village || taluk || district,
            taluk,
            district,
            state,
            pincode,
            landmark,
            source: 'google',
          };
        }
      }
    } catch {
      // Fall through to Nominatim reverse geocoder
    }
  }

  const osmController = new AbortController();
  const osmTimer = setTimeout(() => osmController.abort(), 6500);
  try {
    const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat),
    )}&lon=${encodeURIComponent(String(lng))}&zoom=18&addressdetails=1&accept-language=en`;
    const osmRes = await fetch(osmUrl, {
      signal: osmController.signal,
      headers: {
        'User-Agent': 'villageAgriConnect/1.0 (https://villageagriconnect.app)',
        Accept: 'application/json',
      },
    });
    clearTimeout(osmTimer);
    if (!osmRes.ok) {
      throw new Error(`Reverse geocoding service unavailable (${osmRes.status})`);
    }
    const data = (await osmRes.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };
    const addr = data.address ?? {};
    const village = (
      addr.village ||
      addr.hamlet ||
      addr.town ||
      addr.suburb ||
      addr.city_district ||
      addr.city ||
      ''
    ).trim();
    const taluk = cleanDistrictSuffix(
      (addr.county || addr.subdistrict || addr.municipality || addr.town || '').trim(),
    );
    const district = cleanDistrictSuffix(
      (addr.state_district || addr.district || addr.county || addr.city || '').trim(),
    );
    const state = (addr.state || '').trim();
    const pincode = (addr.postcode || '').replace(/\D/g, '').slice(0, 6);
    const landmark = (
      addr.road ||
      addr.neighbourhood ||
      addr.residential ||
      addr.quarter ||
      addr.amenity ||
      ''
    ).trim();

    return {
      formattedAddress: String(data.display_name || '').trim(),
      village: village || taluk || district,
      taluk: taluk === district ? '' : taluk,
      district,
      state,
      pincode,
      landmark,
      source: 'osm',
    };
  } catch (err) {
    clearTimeout(osmTimer);
    throw err;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/geocode/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    try {
      const result = await reverseGeocodeServerSide(lat, lng);
      res.json(result);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to resolve address from GPS coordinates.';
      res.status(502).json({ error: msg });
    }
  });

  // Phone OTP / Demo Quick Login session token issuer (held in JS memory on client)
  app.post('/api/auth/phone-session', async (req, res) => {
    try {
      const { phone, role, displayName } = req.body ?? {};
      const digits = normalizePhoneDigits(String(phone || ''));
      if (digits.length < 10) {
        res.status(400).json({ error: 'Valid 10-digit phone number is required.' });
        return;
      }
      const { token, uid, normalizedPhone } = signPhoneSessionToken(digits);
      await upsertUserRecord({
        uid,
        phone: normalizedPhone,
        providerPhone: role === 'provider' ? normalizedPhone : '',
        role: role === 'provider' ? 'provider' : 'farmer',
        displayName: typeof displayName === 'string' ? displayName : '',
      });
      res.json({ token, uid, phone: normalizedPhone });
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      if (status === 500) {
        console.error('Failed to issue phone session:', error instanceof Error ? error.message : error);
      }
      res.status(status).json({ error: 'Unable to start phone session.' });
    }
  });

  app.post('/api/auth/sync-profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = req.actor!;
      const { email, phone, providerPhone, role, displayName } = req.body ?? {};
      await upsertUserRecord({
        uid: actor.uid,
        email: typeof email === 'string' ? email : actor.email,
        phone: typeof phone === 'string' ? phone : actor.phone,
        providerPhone: typeof providerPhone === 'string' ? providerPhone : '',
        role: role === 'provider' ? 'provider' : 'farmer',
        displayName: typeof displayName === 'string' ? displayName : '',
      });
      res.json({ ok: true });
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      if (status === 500) {
        console.error('Failed to sync user profile:', error instanceof Error ? error.message : error);
      }
      res.status(status).json({ error: 'Unable to sync profile.' });
    }
  });

  // Real-time Server-Sent Events stream for booking & service updates
  app.get('/api/bookings/stream', requireAuth, (req: AuthRequest, res) => {
    const actor = req.actor!;
    const clientId = crypto.randomUUID();

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.set(clientId, { id: clientId, actor, res });
    writeSseEvent(res, 'connected', { uid: actor.uid });

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(clientId);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(clientId);
    });
  });

  // Fetch farmer & provider bookings + notifications for the authenticated actor
  app.get('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await getActorBookingsAndNotifications(req.actor!);
      res.json(data);
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      const message = error instanceof Error ? error.message : 'Failed to fetch bookings';
      res.status(status).json({ error: message });
    }
  });

  // Create a booking for ANY service (tractors, drone, harvester, soil testing, labour, etc.)
  app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (
        typeof body.serviceId !== 'string' ||
        !body.serviceId.trim() ||
        typeof body.serviceTitle !== 'string' ||
        !body.serviceTitle.trim() ||
        typeof body.categoryName !== 'string' ||
        !body.categoryName.trim() ||
        typeof body.providerId !== 'string' ||
        !body.providerId.trim() ||
        typeof body.scheduledDate !== 'string' ||
        !body.scheduledDate.trim() ||
        typeof body.scheduledTime !== 'string' ||
        !body.scheduledTime.trim() ||
        typeof body.serviceLocation !== 'string' ||
        body.serviceLocation.trim().length < 2
      ) {
        res.status(400).json({ error: 'Missing required booking details.' });
        return;
      }

      const created = await createBookingInDb(req.actor!, body);

      broadcastBookingSync({
        type: 'booking_created',
        booking: created.booking,
        rawProviderId: created.rawProviderId,
        farmerNotification: created.farmerNotification,
        providerNotification: created.providerNotification,
      });

      res.status(201).json({
        booking: created.booking,
        farmerNotification: created.farmerNotification,
      });
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      const message = error instanceof Error ? error.message : 'Failed to create booking';
      res.status(status).json({ error: message });
    }
  });

  // Update booking status (accept, reject, start active, complete, cancel)
  app.patch('/api/bookings/:id/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const nextStatus = req.body?.nextStatus as BookingStatus;
      if (!VALID_BOOKING_STATUSES.has(nextStatus)) {
        res.status(400).json({ error: 'Invalid booking status.' });
        return;
      }

      const updated = await updateBookingStatusInDb({
        actor: req.actor!,
        bookingId: String(req.params.id || ''),
        nextStatus,
        rejectionReason:
          typeof req.body?.rejectionReason === 'string' ? req.body.rejectionReason : undefined,
        providerPhone:
          typeof req.body?.providerPhone === 'string' ? req.body.providerPhone : undefined,
        providerPhotoUrl:
          typeof req.body?.providerPhotoUrl === 'string' ? req.body.providerPhotoUrl : undefined,
      });

      const actorIsFarmer = req.actor!.uid === updated.booking.farmerId;
      broadcastBookingSync({
        type: 'booking_updated',
        booking: updated.booking,
        rawProviderId: updated.rawProviderId,
        farmerNotification: actorIsFarmer && nextStatus === 'cancelled' ? null : updated.notification,
        providerNotification: actorIsFarmer && nextStatus === 'cancelled' ? updated.notification : null,
      });

      res.json({ booking: updated.booking, notification: updated.notification });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update booking status';
      const status = isTransientDbUnavailableError(error) ? 503 : mapActionErrorStatus(message);
      res.status(status).json({ error: message.replace(/^(NotFound|Forbidden|Conflict|BadRequest):\s*/, '') });
    }
  });

  app.patch('/api/bookings/:id/review', requireAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await markBookingReviewedInDb(req.actor!, String(req.params.id || ''));
      broadcastBookingSync({
        type: 'booking_updated',
        booking: updated.booking,
        rawProviderId: updated.rawProviderId,
      });
      res.json({ booking: updated.booking });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to mark review';
      res.status(mapActionErrorStatus(message)).json({ error: message });
    }
  });

  app.delete('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
    try {
      await clearActorBookingsInDb(req.actor!);
      broadcastBookingSync({
        type: 'bookings_cleared',
        actorUid: req.actor!.uid,
      });
      res.json({ ok: true });
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      res.status(status).json({ error: 'Failed to clear bookings.' });
    }
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      await markNotificationReadInDb(req.actor!, String(req.params.id || ''));
      res.json({ ok: true });
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      res.status(status).json({ error: 'Failed to mark notification read.' });
    }
  });

  // Services endpoints so custom provider listings sync across Farmer & Provider sessions
  app.get('/api/services', async (_req, res) => {
    try {
      const list = await listActiveServicesFromDb();
      res.json({ services: list });
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      res.status(status).json({ error: 'Failed to fetch services.' });
    }
  });

  app.get('/api/services/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const list = await listProviderServicesFromDb(req.actor!.uid);
      res.json({ services: list });
    } catch (error) {
      const status = isTransientDbUnavailableError(error) ? 503 : 500;
      res.status(status).json({ error: 'Failed to fetch provider services.' });
    }
  });

  app.post('/api/services', requireAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await upsertServiceInDb(req.actor!, req.body ?? {});
      broadcastServiceSync('service_saved');
      res.status(201).json({ service: saved });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save service';
      res.status(mapActionErrorStatus(message)).json({ error: message });
    }
  });

  app.patch('/api/services/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await updateServiceFlagsInDb(req.actor!, String(req.params.id || ''), {
        isAvailable: typeof req.body?.isAvailable === 'boolean' ? req.body.isAvailable : undefined,
        isDisabled: typeof req.body?.isDisabled === 'boolean' ? req.body.isDisabled : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }
      broadcastServiceSync('service_updated');
      res.json({ service: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update service';
      res.status(mapActionErrorStatus(message)).json({ error: message });
    }
  });

  app.delete('/api/services/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const deleted = await deleteServiceInDb(req.actor!, String(req.params.id || ''));
      if (!deleted) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }
      broadcastServiceSync('service_deleted');
      res.json({ ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete service';
      res.status(mapActionErrorStatus(message)).json({ error: message });
    }
  });

  const isProd = process.env['NODE_ENV'] === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`AgriConnect server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
