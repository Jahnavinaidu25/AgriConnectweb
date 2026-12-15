import { normalizeKarnatakaDistrict, normalizeStateName } from '../data/catalog';
import { matchKarnatakaHubLocations } from './marketplaceRules';

export interface DetectedCoordinates {
  lat: number;
  lng: number;
}

export type LiveGpsErrorReason =
  | 'unsupported'
  | 'insecure_context'
  | 'denied'
  | 'unavailable'
  | 'timeout';

export interface LiveGpsResult {
  coords: DetectedCoordinates | null;
  accuracyMeters?: number;
  errorReason?: LiveGpsErrorReason;
}

export interface ReverseGeocodeAddress {
  formattedAddress: string;
  village: string;
  taluk: string;
  district: string;
  state: string;
  pincode: string;
  landmark: string;
  source: 'google' | 'osm';
}

export interface LocationSearchResult {
  label: string;
  formattedAddress: string;
  village: string;
  district: string;
  state: string;
  lat: number;
  lng: number;
  source: 'google' | 'osm' | 'hub';
}

export interface GeoDetectResult {
  coords: DetectedCoordinates | null;
  source: 'gps' | 'network' | 'fallback' | 'none';
  cityHint?: string;
  errorReason?: 'denied' | 'timeout' | 'unavailable' | 'unsupported' | 'insecure_context';
}

function requestBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Geolocation not supported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function isLocalhostHostname(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.localhost')
  );
}

/**
 * Strict, HTTPS-compatible live browser GPS detection.
 * Never returns hardcoded or IP-approximated fallback coordinates.
 */
export async function detectLiveFarmGps(): Promise<LiveGpsResult> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { coords: null, errorReason: 'unsupported' };
  }

  if (!window.isSecureContext && !isLocalhostHostname(window.location.hostname)) {
    return { coords: null, errorReason: 'insecure_context' };
  }

  if (!('geolocation' in navigator)) {
    return { coords: null, errorReason: 'unsupported' };
  }

  try {
    const pos = await requestBrowserPosition({
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    });
    return {
      coords: {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      },
      accuracyMeters: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : undefined,
    };
  } catch (firstErr) {
    const code = (firstErr as GeolocationPositionError | undefined)?.code;
    if (code === 1) {
      return { coords: null, errorReason: 'denied' };
    }

    // Retry once with standard browser positioning in case high-accuracy GPS chip timed out indoors
    try {
      const retryPos = await requestBrowserPosition({
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 15000,
      });
      return {
        coords: {
          lat: Number(retryPos.coords.latitude.toFixed(6)),
          lng: Number(retryPos.coords.longitude.toFixed(6)),
        },
        accuracyMeters: Number.isFinite(retryPos.coords.accuracy)
          ? Math.round(retryPos.coords.accuracy)
          : undefined,
      };
    } catch (secondErr) {
      const retryCode = (secondErr as GeolocationPositionError | undefined)?.code;
      if (retryCode === 1) return { coords: null, errorReason: 'denied' };
      if (retryCode === 3) return { coords: null, errorReason: 'timeout' };
      return { coords: null, errorReason: 'unavailable' };
    }
  }
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number,
): Promise<ReverseGeocodeAddress> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(
      `/api/geocode/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
      { signal: controller.signal },
    );
    window.clearTimeout(timer);
    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(errBody?.error || 'Unable to identify farm address from coordinates.');
    }
    const raw = (await res.json()) as ReverseGeocodeAddress;
    const state = normalizeStateName(raw.state);
    const district =
      state === 'Karnataka'
        ? normalizeKarnatakaDistrict(raw.district)
        : String(raw.district || '').trim();

    return {
      formattedAddress: String(raw.formattedAddress || '').trim(),
      village: String(raw.village || '').trim(),
      taluk: String(raw.taluk || '').trim(),
      district,
      state,
      pincode: String(raw.pincode || '').replace(/\D/g, '').slice(0, 6),
      landmark: String(raw.landmark || '').trim(),
      source: raw.source === 'google' ? 'google' : 'osm',
    };
  } catch (error) {
    window.clearTimeout(timer);
    throw error;
  }
}

export async function searchLocationPlaces(
  query: string,
  signal?: AbortSignal,
): Promise<LocationSearchResult[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  const hubFallback = (): LocationSearchResult[] =>
    matchKarnatakaHubLocations(clean).map((h) => ({
      label: h.displayName,
      formattedAddress: h.formattedAddress,
      village: h.village,
      district: h.district,
      state: h.state,
      lat: h.lat,
      lng: h.lng,
      source: 'hub',
    }));

  try {
    const res = await fetch(
      `/api/geocode/search?q=${encodeURIComponent(clean)}`,
      signal ? { signal } : undefined,
    );
    if (!res.ok) {
      return hubFallback();
    }
    const payload = (await res.json()) as {
      results?: (Partial<LocationSearchResult> & { displayName?: string })[];
    };
    const remote = Array.isArray(payload?.results) ? payload.results : [];
    const normalized = remote
      .filter((item) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)))
      .map((item) => {
        const state = normalizeStateName(item.state || 'Karnataka');
        const district =
          state === 'Karnataka'
            ? normalizeKarnatakaDistrict(item.district || '')
            : String(item.district || '').trim();
        const display = String(item.displayName || item.label || item.formattedAddress || clean).trim();
        return {
          label: display,
          formattedAddress: String(item.formattedAddress || display || clean).trim(),
          village: String(item.village || '').trim(),
          district,
          state,
          lat: Number(Number(item.lat).toFixed(6)),
          lng: Number(Number(item.lng).toFixed(6)),
          source: item.source === 'google' ? 'google' : item.source === 'osm' ? 'osm' : 'hub',
        } satisfies LocationSearchResult;
      });

    if (normalized.length > 0) {
      return normalized;
    }
    return hubFallback();
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      return [];
    }
    return hubFallback();
  }
}

/**
 * Legacy helper retained for nearby-tractor quick browser location checks without hardcoded coordinates unless provided by caller.
 */
export async function detectDeviceLocation(
  fallbackCoords?: DetectedCoordinates,
): Promise<GeoDetectResult> {
  const live = await detectLiveFarmGps();
  if (live.coords) {
    return {
      coords: live.coords,
      source: 'gps',
    };
  }

  if (fallbackCoords) {
    return {
      coords: {
        lat: Number(fallbackCoords.lat.toFixed(6)),
        lng: Number(fallbackCoords.lng.toFixed(6)),
      },
      source: 'fallback',
      errorReason: live.errorReason,
    };
  }

  return {
    coords: null,
    source: 'none',
    errorReason: live.errorReason,
  };
}
