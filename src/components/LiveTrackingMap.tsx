import { useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { CheckCircle2, Clock, Loader2, MapPin, Move, Navigation, ShieldCheck, Tractor } from 'lucide-react';
import { LocationHub } from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import { PreferredLanguage, ServiceListing } from '../types/marketplace';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

interface RouteDetails {
  distanceMeters: number;
  durationMillis: number;
}

interface MapPolyline {
  setMap: (map: unknown) => void;
  getMap: () => unknown;
  setOptions: (opts: { strokeColor?: string; strokeWeight?: number; strokeOpacity?: number }) => void;
}

interface ComputedRoute {
  createPolylines: () => MapPolyline[];
  viewport?: unknown;
  distanceMeters?: number;
  durationMillis?: number;
}

interface RoutesComputeResult {
  routes?: ComputedRoute[];
}

interface RoutesLibraryLike {
  Route: {
    computeRoutes: (request: {
      origin: { lat: number; lng: number };
      destination: { lat: number; lng: number };
      travelMode: string;
      fields: string[];
    }) => Promise<RoutesComputeResult>;
  };
}

function serializeCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

function isQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError')
  );
}

function RoutePolylineOverlay({
  originLat,
  originLng,
  destLat,
  destLng,
  onRouteSummary,
  onRouteLoading,
}: {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  onRouteSummary: (details: RouteDetails | null) => void;
  onRouteLoading: (loading: boolean) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as RoutesLibraryLike | null;

  const polylinesRef = useRef<MapPolyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<RoutesComputeResult>;
  } | null>(null);
  const onRouteSummaryRef = useRef(onRouteSummary);
  const onRouteLoadingRef = useRef(onRouteLoading);

  useEffect(() => {
    onRouteSummaryRef.current = onRouteSummary;
    onRouteLoadingRef.current = onRouteLoading;
  });

  const originKey = serializeCoords(originLat, originLng);
  const destKey = serializeCoords(destLat, destLng);

  useEffect(() => {
    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onRouteLoadingRef.current(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: Promise<RoutesComputeResult>;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onRouteLoadingRef.current(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);

        if (!routes || routes.length === 0) {
          onRouteSummaryRef.current(null);
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#047857',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport && typeof map.fitBounds === 'function') {
          map.fitBounds(primaryRoute.viewport as never);
        }

        onRouteSummaryRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);
        onRouteSummaryRef.current(null);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, originLat, originLng, destLat, destLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

function MapsStatusGuard({
  t,
  children,
}: {
  t: TranslationBundle;
  children: React.ReactNode;
}) {
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-[320px] w-full rounded-xl border border-[#E2E8E4] dark:border-[#26362C] bg-[#F7F9F7] dark:bg-[#131D17] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-6 h-6 text-[#4A5951] dark:text-[#9BB0A3] mb-2" />
        <p className="text-sm font-medium text-[#111C16] dark:text-[#EDF5EF]">{t.mapTracking.mapUnavailable}</p>
      </div>
    );
  }

  return <>{children}</>;
}

interface BookingLiveTrackerMapProps {
  t: TranslationBundle;
  providerLat: number;
  providerLng: number;
  farmerLat: number;
  farmerLng: number;
  providerName: string;
  serviceTitle: string;
  farmerLocationLabel: string;
  sharingActive: boolean;
  statusNote?: string;
}

export function BookingLiveTrackerMap({
  t,
  providerLat,
  providerLng,
  farmerLat,
  farmerLng,
  providerName,
  serviceTitle,
  farmerLocationLabel,
  sharingActive,
  statusNote,
}: BookingLiveTrackerMapProps) {
  const [selectedPin, setSelectedPin] = useState<'provider' | 'farmer' | null>(null);
  const [routeSummary, setRouteSummary] = useState<RouteDetails | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="h-[260px] w-full rounded-xl border border-[#E2E8E4] dark:border-[#26362C] bg-[#F7F9F7] dark:bg-[#131D17] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-6 h-6 text-[#4A5951] dark:text-[#9BB0A3] mb-2" />
        <p className="text-sm font-medium text-[#111C16] dark:text-[#EDF5EF]">{t.mapTracking.mapUnavailable}</p>
      </div>
    );
  }

  const centerLat = (providerLat + farmerLat) / 2;
  const centerLng = (providerLng + farmerLng) / 2;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              sharingActive ? 'bg-emerald-600 animate-pulse' : 'bg-amber-500'
            }`}
          />
          <span className="font-semibold text-[#111C16] dark:text-[#EDF5EF]">
            {sharingActive ? t.mapTracking.providerSharingActive : t.mapTracking.providerSharingWaiting}
          </span>
        </div>

        <div className="flex items-center gap-4 text-[#111C16] dark:text-[#EDF5EF] font-mono-num">
          {routeLoading ? (
            <span className="text-[#4A5951] dark:text-[#9BB0A3]">{t.mapTracking.calculatingRoute}</span>
          ) : routeSummary ? (
            <>
              <span className="inline-flex items-center gap-1">
                <Navigation className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {t.mapTracking.routeDistance}:{' '}
                  <strong>{(routeSummary.distanceMeters / 1000).toFixed(1)} km</strong>
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>
                  {t.mapTracking.routeEta}:{' '}
                  <strong>{Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min</strong>
                </span>
              </span>
            </>
          ) : null}
        </div>
      </div>

      <APIProvider
        apiKey={GOOGLE_MAPS_API_KEY}
        libraries={['marker', 'routes']}
      >
        <MapsStatusGuard t={t}>
          <div className="h-[280px] w-full rounded-xl overflow-hidden border border-[#E2E8E4] dark:border-[#26362C] bg-slate-100 dark:bg-[#131D17]">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: centerLat, lng: centerLng }}
              defaultZoom={11}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              <RoutePolylineOverlay
                originLat={providerLat}
                originLng={providerLng}
                destLat={farmerLat}
                destLng={farmerLng}
                onRouteSummary={setRouteSummary}
                onRouteLoading={setRouteLoading}
              />

              <AdvancedMarker
                position={{ lat: providerLat, lng: providerLng }}
                onClick={() => setSelectedPin('provider')}
                title={providerName}
              >
                <Pin
                  background="#047857"
                  borderColor="#064e3b"
                  glyphColor="#ffffff"
                >
                  <Tractor className="w-4 h-4" />
                </Pin>
              </AdvancedMarker>

              <AdvancedMarker
                position={{ lat: farmerLat, lng: farmerLng }}
                onClick={() => setSelectedPin('farmer')}
                title={farmerLocationLabel}
              >
                <Pin
                  background="#d97706"
                  borderColor="#92400e"
                  glyphColor="#ffffff"
                >
                  <MapPin className="w-4 h-4" />
                </Pin>
              </AdvancedMarker>

              {selectedPin === 'provider' && (
                <InfoWindow
                  position={{ lat: providerLat, lng: providerLng }}
                  onCloseClick={() => setSelectedPin(null)}
                >
                  <div className="p-1 text-xs space-y-0.5 max-w-[200px]">
                    <div className="font-bold text-[#111C16]">{providerName}</div>
                    <div className="text-[#4A5951]">{serviceTitle}</div>
                  </div>
                </InfoWindow>
              )}

              {selectedPin === 'farmer' && (
                <InfoWindow
                  position={{ lat: farmerLat, lng: farmerLng }}
                  onCloseClick={() => setSelectedPin(null)}
                >
                  <div className="p-1 text-xs space-y-0.5 max-w-[200px]">
                    <div className="font-bold text-[#111C16]">
                      {t.mapTracking.farmerPinLabel}
                    </div>
                    <div className="text-[#4A5951]">{farmerLocationLabel}</div>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </div>
        </MapsStatusGuard>
      </APIProvider>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-emerald-700 inline-block" />
          <span>{t.mapTracking.providerPinLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-amber-600 inline-block" />
          <span>{t.mapTracking.farmerPinLabel}</span>
        </span>
      </div>
    </div>
  );
}

function MapViewportSync({ lat, lng, zoom }: { lat: number; lng: number; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    if (typeof map.panTo === 'function') {
      map.panTo({ lat, lng });
    }
    if (typeof zoom === 'number' && typeof map.setZoom === 'function') {
      map.setZoom(zoom);
    }
  }, [map, lat, lng, zoom]);
  return null;
}

interface FarmLocationPreviewMapProps {
  t: TranslationBundle;
  lat: number;
  lng: number;
  label: string;
  heightClass?: string;
}

export function FarmLocationPreviewMap({
  t,
  lat,
  lng,
  label,
  heightClass = 'h-[190px]',
}: FarmLocationPreviewMapProps) {
  const [openInfo, setOpenInfo] = useState(false);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div
        className={`${heightClass} w-full rounded-xl border border-[#E2E8E4] dark:border-[#26362C] bg-[#F7F9F7] dark:bg-[#131D17] flex flex-col items-center justify-center p-4 text-center`}
      >
        <MapPin className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mb-1" />
        <p className="text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">{label}</p>
        <p className="text-[11px] font-mono-num text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['marker']}>
      <MapsStatusGuard t={t}>
        <div className={`${heightClass} w-full rounded-xl overflow-hidden border border-[#E2E8E4] dark:border-[#26362C] bg-slate-100 dark:bg-[#131D17]`}>
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat, lng }}
            defaultZoom={13}
            gestureHandling="cooperative"
            streetViewControl={false}
            mapTypeControl={false}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ width: '100%', height: '100%' }}
          >
            <MapViewportSync lat={lat} lng={lng} zoom={13} />
            <AdvancedMarker
              position={{ lat, lng }}
              onClick={() => setOpenInfo(true)}
              title={label}
            >
              <Pin background="#d97706" borderColor="#92400e" glyphColor="#ffffff">
                <MapPin className="w-4 h-4" />
              </Pin>
            </AdvancedMarker>
            {openInfo && (
              <InfoWindow position={{ lat, lng }} onCloseClick={() => setOpenInfo(false)}>
                <div className="p-1 text-xs space-y-0.5 max-w-[200px]">
                  <div className="font-bold text-[#111C16]">{t.mapTracking.farmerPinLabel}</div>
                  <div className="text-[#4A5951]">{label}</div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </div>
      </MapsStatusGuard>
    </APIProvider>
  );
}

interface FarmLocationPickerMapProps {
  t: TranslationBundle;
  language: PreferredLanguage;
  lat: number;
  lng: number;
  label?: string;
  confirmed?: boolean;
  resolvingAddress?: boolean;
  onCoordsChange: (coords: { lat: number; lng: number }) => void;
  onConfirmLocation?: () => void;
  heightClass?: string;
}

export function FarmLocationPickerMap({
  t,
  language,
  lat,
  lng,
  label,
  confirmed = false,
  resolvingAddress = false,
  onCoordsChange,
  onConfirmLocation,
  heightClass = 'h-[240px]',
}: FarmLocationPickerMapProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const [openInfo, setOpenInfo] = useState(false);

  const handleMarkerDragEnd = (ev: unknown) => {
    const e = ev as { latLng?: { lat: (() => number) | number; lng: (() => number) | number } | null };
    const ll = e?.latLng;
    if (!ll) return;
    const nextLat = typeof ll.lat === 'function' ? ll.lat() : Number(ll.lat);
    const nextLng = typeof ll.lng === 'function' ? ll.lng() : Number(ll.lng);
    if (Number.isFinite(nextLat) && Number.isFinite(nextLng)) {
      onCoordsChange({
        lat: Number(nextLat.toFixed(6)),
        lng: Number(nextLng.toFixed(6)),
      });
    }
  };

  return (
    <div className="rounded-xl border border-emerald-700/30 dark:border-emerald-500/30 bg-white dark:bg-[#131D17] overflow-hidden">
      <div className="px-3 py-2 bg-emerald-50/70 dark:bg-emerald-950/40 border-b border-[#E2E8E4] dark:border-[#26362C] flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#111C16] dark:text-[#EDF5EF]">
          <Move className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{xt.adjustMarkerHint}</span>
        </span>
        {resolvingAddress && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>{xt.gpsDetectingAddress}</span>
          </span>
        )}
      </div>

      {!GOOGLE_MAPS_API_KEY ? (
        <div
          className={`${heightClass} w-full bg-[#F7F9F7] dark:bg-[#101914] flex flex-col items-center justify-center p-4 text-center space-y-2`}
        >
          <MapPin className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <p className="text-xs font-semibold text-[#111C16] dark:text-[#EDF5EF]">
            {label || t.mapTracking.farmerPinLabel}
          </p>
          <p className="text-xs font-mono-num text-[#4A5951] dark:text-[#9BB0A3]">
            {lat.toFixed(6)}, {lng.toFixed(6)}
          </p>
          <p className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3]">{t.mapTracking.mapUnavailable}</p>
        </div>
      ) : (
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY} libraries={['marker']}>
          <MapsStatusGuard t={t}>
            <div className={`${heightClass} w-full bg-slate-100 dark:bg-[#101914]`}>
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={{ lat, lng }}
                defaultZoom={15}
                gestureHandling="greedy"
                streetViewControl={false}
                mapTypeControl={false}
                internalUsageAttributionIds={ATTRIBUTION_IDS}
                onClick={(ev) => {
                  const ll = ev.detail?.latLng;
                  if (ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng)) {
                    onCoordsChange({
                      lat: Number(ll.lat.toFixed(6)),
                      lng: Number(ll.lng.toFixed(6)),
                    });
                  }
                }}
                style={{ width: '100%', height: '100%' }}
              >
                <MapViewportSync lat={lat} lng={lng} />
                <AdvancedMarker
                  position={{ lat, lng }}
                  draggable={true}
                  onDragEnd={handleMarkerDragEnd}
                  onClick={() => setOpenInfo(true)}
                  title={label || t.mapTracking.farmerPinLabel}
                >
                  <Pin background="#047857" borderColor="#064e3b" glyphColor="#ffffff">
                    <MapPin className="w-4 h-4" />
                  </Pin>
                </AdvancedMarker>
                {openInfo && (
                  <InfoWindow position={{ lat, lng }} onCloseClick={() => setOpenInfo(false)}>
                    <div className="p-1 text-xs space-y-0.5 max-w-[210px]">
                      <div className="font-bold text-[#111C16]">
                        {label || t.mapTracking.farmerPinLabel}
                      </div>
                      <div className="font-mono-num text-[#4A5951]">
                        {lat.toFixed(5)}, {lng.toFixed(5)}
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            </div>
          </MapsStatusGuard>
        </APIProvider>
      )}

      <div className="px-3 py-2.5 bg-[#F7F9F7] dark:bg-[#101914] border-t border-[#E2E8E4] dark:border-[#26362C] flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono-num text-[#4A5951] dark:text-[#9BB0A3]">
          GPS: {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>

        {onConfirmLocation && (
          <button
            type="button"
            onClick={onConfirmLocation}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              confirmed
                ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200 border border-emerald-700/30'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{confirmed ? xt.locationConfirmedBadge : xt.confirmLocationBtn}</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface MarketplaceServicesMapProps {
  t: TranslationBundle;
  hub: LocationHub;
  services: Array<ServiceListing & { distanceKm: number; displayTitle: string }>;
  onSelectService: (svc: ServiceListing) => void;
}

export function MarketplaceServicesMap({
  t,
  hub,
  services,
  onSelectService,
}: MarketplaceServicesMapProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="h-[380px] w-full rounded-xl border border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#131D17] flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-6 h-6 text-[#4A5951] dark:text-[#9BB0A3] mb-2" />
        <p className="text-sm font-medium text-[#111C16] dark:text-[#EDF5EF]">{t.mapTracking.mapUnavailable}</p>
      </div>
    );
  }

  const activeService = services.find((s) => s.id === activeId) ?? null;

  return (
    <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF]">{t.mapTracking.servicesMapTitle}</h3>
          <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.mapTracking.servicesMapHint}</p>
        </div>
        <span className="text-xs text-[#4A5951] dark:text-[#9BB0A3] font-mono-num">
          {hub.name} ({hub.district})
        </span>
      </div>

      <APIProvider
        apiKey={GOOGLE_MAPS_API_KEY}
        libraries={['marker']}
      >
        <MapsStatusGuard t={t}>
          <div className="h-[420px] w-full rounded-xl overflow-hidden border border-[#E2E8E4] dark:border-[#26362C] bg-slate-100 dark:bg-[#101914]">
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat: hub.lat, lng: hub.lng }}
              defaultZoom={10}
              gestureHandling="cooperative"
              streetViewControl={false}
              mapTypeControl={false}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              <MapViewportSync lat={hub.lat} lng={hub.lng} />

              {/* Farmer's selected area center marker */}
              <AdvancedMarker
                position={{ lat: hub.lat, lng: hub.lng }}
                title={hub.name}
              >
                <Pin
                  background="#d97706"
                  borderColor="#92400e"
                  glyphColor="#ffffff"
                >
                  <MapPin className="w-4 h-4" />
                </Pin>
              </AdvancedMarker>

              {services.map((svc) => (
                <AdvancedMarker
                  key={svc.id}
                  position={{ lat: svc.lat, lng: svc.lng }}
                  onClick={() => setActiveId(svc.id)}
                  title={`${svc.displayTitle} — ₹${svc.price}`}
                >
                  <Pin
                    background={svc.isAvailable ? '#047857' : '#64748b'}
                    borderColor="#064e3b"
                    glyphColor="#ffffff"
                  >
                    <Tractor className="w-4 h-4" />
                  </Pin>
                </AdvancedMarker>
              ))}

              {activeService && (
                <InfoWindow
                  position={{ lat: activeService.lat, lng: activeService.lng }}
                  onCloseClick={() => setActiveId(null)}
                >
                  <div className="p-1 space-y-1.5 min-w-[190px] max-w-[240px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#111C16]">
                        {activeService.displayTitle}
                      </span>
                      {activeService.providerVerified && (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      )}
                    </div>
                    {(activeService.horsepower || activeService.tractorCategory) && (
                      <div className="text-[11px] font-medium text-emerald-800">
                        {[
                          activeService.brand,
                          activeService.horsepower ? `${activeService.horsepower} HP` : '',
                          activeService.tractorCategory,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                    <div className="text-xs text-[#4A5951]">
                      {activeService.providerName} · {activeService.district} ({activeService.distanceKm} km)
                    </div>
                    <div className="text-sm font-bold font-mono-num text-[#111C16]">
                      ₹{activeService.price.toLocaleString('en-IN')}{' '}
                      <span className="text-xs font-normal text-[#4A5951]">
                        / {t.priceUnits[activeService.priceUnit] ?? activeService.priceUnit}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectService(activeService)}
                      className="w-full py-1.5 px-3 bg-emerald-700 text-white text-xs font-semibold rounded-md hover:bg-emerald-800 cursor-pointer"
                    >
                      {t.marketplace.bookNow}
                    </button>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </div>
        </MapsStatusGuard>
      </APIProvider>
    </div>
  );
}
