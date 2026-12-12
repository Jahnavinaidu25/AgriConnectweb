export interface DetectedCoordinates {
  lat: number;
  lng: number;
}

export interface GeoDetectResult {
  coords: DetectedCoordinates | null;
  source: 'gps' | 'network' | 'fallback' | 'none';
  cityHint?: string;
  errorReason?: 'denied' | 'timeout' | 'unavailable';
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

async function fetchNetworkApproxCoords(): Promise<{
  lat: number;
  lng: number;
  cityHint?: string;
} | null> {
  const endpoints: Array<{
    url: string;
    parse: (data: Record<string, unknown>) => { lat: number; lng: number; cityHint?: string } | null;
  }> = [
    {
      url: 'https://get.geojs.io/v1/ip/geo.json',
      parse: (d) => {
        const lat = Number(d.latitude);
        const lng = Number(d.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const city = typeof d.city === 'string' ? d.city : '';
        const region = typeof d.region === 'string' ? d.region : '';
        return {
          lat,
          lng,
          cityHint: [city, region].filter(Boolean).join(', ') || undefined,
        };
      },
    },
    {
      url: 'https://ipapi.co/json/',
      parse: (d) => {
        const lat = Number(d.latitude);
        const lng = Number(d.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const city = typeof d.city === 'string' ? d.city : '';
        const region = typeof d.region === 'string' ? d.region : '';
        return {
          lat,
          lng,
          cityHint: [city, region].filter(Boolean).join(', ') || undefined,
        };
      },
    },
  ];

  for (const ep of endpoints) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(ep.url, { signal: controller.signal });
      window.clearTimeout(timer);
      if (!res.ok) continue;
      const json = (await res.json()) as Record<string, unknown>;
      const parsed = ep.parse(json);
      if (parsed) return parsed;
    } catch {
      window.clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Multi-stage location detector:
 * 1) High-accuracy device GPS (5.5s timeout)
 * 2) Standard / cached network-assisted browser geolocation (8s timeout)
 * 3) Free HTTPS IP geolocation fallback (useful when preview iframe/desktop blocks GPS)
 * 4) Optional caller fallback hub coordinates so flows never stall.
 */
export async function detectDeviceLocation(
  fallbackCoords?: DetectedCoordinates,
): Promise<GeoDetectResult> {
  let errorReason: GeoDetectResult['errorReason'] | undefined;

  if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    try {
      const pos = await requestBrowserPosition({
        enableHighAccuracy: true,
        timeout: 5500,
        maximumAge: 60000,
      });
      return {
        coords: {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        },
        source: 'gps',
      };
    } catch (firstErr) {
      const geoErr = firstErr as GeolocationPositionError | undefined;
      const code = geoErr?.code;
      if (code === 1) {
        errorReason = 'denied';
      } else if (code === 3) {
        errorReason = 'timeout';
      } else {
        errorReason = 'unavailable';
      }

      if (code !== 1) {
        try {
          const retryPos = await requestBrowserPosition({
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 300000,
          });
          return {
            coords: {
              lat: Number(retryPos.coords.latitude.toFixed(6)),
              lng: Number(retryPos.coords.longitude.toFixed(6)),
            },
            source: 'gps',
          };
        } catch (secondErr) {
          const retryCode = (secondErr as GeolocationPositionError | undefined)?.code;
          if (retryCode === 1) errorReason = 'denied';
          else if (retryCode === 3) errorReason = 'timeout';
          else errorReason = 'unavailable';
        }
      }
    }
  } else {
    errorReason = 'unavailable';
  }

  const netLoc = await fetchNetworkApproxCoords();
  if (netLoc) {
    return {
      coords: {
        lat: Number(netLoc.lat.toFixed(6)),
        lng: Number(netLoc.lng.toFixed(6)),
      },
      source: 'network',
      cityHint: netLoc.cityHint,
      errorReason,
    };
  }

  if (fallbackCoords) {
    return {
      coords: {
        lat: Number(fallbackCoords.lat.toFixed(6)),
        lng: Number(fallbackCoords.lng.toFixed(6)),
      },
      source: 'fallback',
      errorReason,
    };
  }

  return {
    coords: null,
    source: 'none',
    errorReason,
  };
}
