import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  LocateFixed,
  Lock,
  Map as MapIcon,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Tractor,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import {
  getHubCoordsForLocation,
  subscribeToBookingTracking,
  updateFarmerTrackingLocation,
} from '../services/firestoreService';
import {
  Booking,
  BookingStatus,
  LiveTracking,
  PreferredLanguage,
  ServiceListing,
  formatBookingDetailsEntries,
} from '../types/marketplace';
import { BookingLiveTrackerMap } from './LiveTrackingMap';
import { VoiceMicButton } from './VoiceInputControl';
import { detectLiveFarmGps } from '../utils/geolocation';

interface FarmerBookingsViewProps {
  t: TranslationBundle;
  language: PreferredLanguage;
  bookings: Booking[];
  services: ServiceListing[];
  farmerFallbackLat: number;
  farmerFallbackLng: number;
  onCancelBooking: (booking: Booking) => Promise<void>;
  onSubmitReview: (booking: Booking, rating: number, comment: string) => Promise<void>;
  onBrowseMarketplace: () => void;
  onLoadDemoData?: () => Promise<void>;
}

type BookingTab = 'active' | 'completed' | 'cancelled';

export function FarmerBookingsView({
  t,
  language,
  bookings,
  services,
  farmerFallbackLat,
  farmerFallbackLng,
  onCancelBooking,
  onSubmitReview,
  onBrowseMarketplace,
  onLoadDemoData,
}: FarmerBookingsViewProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const [tab, setTab] = useState<BookingTab>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [expandedMapIds, setExpandedMapIds] = useState<Record<string, boolean>>({});
  const [trackingByBooking, setTrackingByBooking] = useState<Record<string, LiveTracking | null>>({});
  const [gpsBusyId, setGpsBusyId] = useState<string | null>(null);

  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const active = bookings.filter((b) => ['pending', 'accepted', 'active'].includes(b.status));
    const completed = bookings.filter((b) => b.status === 'completed');
    const cancelled = bookings.filter((b) => ['cancelled', 'rejected'].includes(b.status));
    return { active, completed, cancelled };
  }, [bookings]);

  const unreviewedCompleted = useMemo(
    () => grouped.completed.filter((b) => !b.hasReview),
    [grouped.completed],
  );

  const trackableBookings = useMemo(
    () => grouped.active.filter((b) => b.status === 'accepted' || b.status === 'active'),
    [grouped.active],
  );

  useEffect(() => {
    if (trackableBookings.length === 0) return;
    const unsubs = trackableBookings.map((b) =>
      subscribeToBookingTracking(b.id, (data) => {
        setTrackingByBooking((prev) => ({ ...prev, [b.id]: data }));
      }),
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [trackableBookings]);

  const displayed = grouped[tab];

  const statusMeta = (status: BookingStatus) => {
    switch (status) {
      case 'pending':
        return { label: t.bookingsView.statusPending, icon: Clock, cls: 'text-amber-700 dark:text-amber-400', step: 1 };
      case 'accepted':
        return { label: t.bookingsView.statusAccepted, icon: CheckCircle2, cls: 'text-emerald-700 dark:text-emerald-400', step: 2 };
      case 'active':
        return { label: t.bookingsView.statusActive, icon: Clock, cls: 'text-emerald-800 dark:text-emerald-300', step: 3 };
      case 'completed':
        return { label: t.bookingsView.statusCompleted, icon: CheckCircle2, cls: 'text-emerald-800 dark:text-emerald-300', step: 4 };
      case 'rejected':
        return { label: t.bookingsView.statusRejected, icon: XCircle, cls: 'text-red-700 dark:text-red-400', step: 0 };
      case 'cancelled':
        return { label: t.bookingsView.statusCancelled, icon: XCircle, cls: 'text-slate-600 dark:text-slate-400', step: 0 };
    }
  };

  const handleCancel = async (b: Booking) => {
    setBusyId(b.id);
    setActionError(null);
    try {
      await onCancelBooking(b);
      setTab('cancelled');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTriggerDemoData = async () => {
    if (!onLoadDemoData || loadingDemo) return;
    setLoadingDemo(true);
    setActionError(null);
    try {
      await onLoadDemoData();
      setTab('active');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load demo bookings.');
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setBusyId(reviewTarget.id);
    setReviewError(null);
    try {
      await onSubmitReview(reviewTarget, rating, comment.trim());
      setReviewTarget(null);
      setComment('');
      setRating(5);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setBusyId(null);
    }
  };

  const getFallbackTrackingCoords = (b: Booking) => {
    const matchedSvc = services.find((s) => s.id === b.serviceId);
    const hubCoords = getHubCoordsForLocation(b.serviceLocation);
    const baseFarmerLat = Number.isFinite(b.farmerLat) ? (b.farmerLat as number) : hubCoords.lat || farmerFallbackLat;
    const baseFarmerLng = Number.isFinite(b.farmerLng) ? (b.farmerLng as number) : hubCoords.lng || farmerFallbackLng;
    const baseProviderLat = matchedSvc?.lat ?? baseFarmerLat + 0.035;
    const baseProviderLng = matchedSvc?.lng ?? baseFarmerLng + 0.035;
    const sameSpot =
      Math.abs(baseProviderLat - baseFarmerLat) < 0.002 &&
      Math.abs(baseProviderLng - baseFarmerLng) < 0.002;
    return {
      farmerLat: baseFarmerLat,
      farmerLng: baseFarmerLng,
      providerLat: sameSpot ? baseProviderLat + 0.035 : baseProviderLat,
      providerLng: sameSpot ? baseProviderLng + 0.035 : baseProviderLng,
    };
  };

  const handleUseMyFieldGps = async (b: Booking) => {
    setGpsBusyId(b.id);
    setActionError(null);
    const fallback = getFallbackTrackingCoords(b);

    try {
      const geo = await detectLiveFarmGps();
      if (!geo.coords) {
        const errMap: Record<string, string> = {
          denied: xt.gpsErrorDenied,
          timeout: xt.gpsErrorTimeout,
          insecure_context: xt.gpsErrorInsecure,
          unsupported: xt.gpsErrorUnsupported,
          unavailable: xt.gpsErrorUnavailable,
        };
        setActionError(errMap[geo.errorReason || 'unavailable'] || xt.gpsErrorUnavailable);
        return;
      }
      await updateFarmerTrackingLocation({
        booking: b,
        farmerLat: geo.coords.lat,
        farmerLng: geo.coords.lng,
        fallbackProviderLat: fallback.providerLat,
        fallbackProviderLng: fallback.providerLng,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update field location.');
    } finally {
      setGpsBusyId(null);
    }
  };

  const renderProgress = (step: number) => {
    if (step === 0) return null;
    const steps = [
      { idx: 1, label: t.bookingsView.stepRequested },
      { idx: 2, label: t.bookingsView.stepAccepted },
      { idx: 3, label: t.bookingsView.stepStarted },
      { idx: 4, label: t.bookingsView.stepCompleted },
    ];
    return (
      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
        {steps.map((st, i) => (
          <div key={st.idx} className="flex items-center gap-2">
            <span
              className={`font-medium ${step >= st.idx ? 'text-emerald-800 dark:text-emerald-300' : 'text-[#4A5951]/60 dark:text-[#9BB0A3]/60'}`}
            >
              {st.idx}. {st.label}
            </span>
            {i < steps.length - 1 && (
              <span aria-hidden="true" className="text-[#E2E8E4] dark:text-[#26362C]">
                —
              </span>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#26362C]">
        <div>
          <h1 className="text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF]">{t.bookingsView.title}</h1>
          <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] mt-1">{t.bookingsView.subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg self-start">
          {(['active', 'completed', 'cancelled'] as BookingTab[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === key ? 'bg-emerald-700 text-white' : 'text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
              }`}
            >
              <span>{t.bookingsView[key]}</span>{' '}
              <span className="font-mono-num">({grouped[key].length})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Direct-to-Rate Prompt as soon as Provider completes work */}
      {unreviewedCompleted.length > 0 && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-700/30 dark:border-emerald-500/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
              {t.bookingsView.readyToRateTitle} ({unreviewedCompleted.length})
            </div>
            <p className="text-xs text-emerald-900 dark:text-emerald-300 mt-0.5">{t.bookingsView.readyToRateHint}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = unreviewedCompleted[0];
              setTab('completed');
              setReviewTarget(target);
              setReviewError(null);
              setRating(5);
              setComment('');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 shrink-0 cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-white" />
            <span>{t.bookingsView.rateReview}</span>
          </button>
        </div>
      )}

      {actionError && (
        <div role="alert" className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-xl text-xs font-medium text-red-800 dark:text-red-200">
          {actionError}
        </div>
      )}

      {displayed.length === 0 ? (
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-[#111C16] dark:text-[#EDF5EF]">{t.bookingsView.noBookings}</p>
          <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] mt-1">{t.bookingsView.noBookingsHint}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBrowseMarketplace}
              className="px-5 py-2.5 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              {t.bookingsView.browseServices}
            </button>
            {onLoadDemoData && (
              <button
                type="button"
                disabled={loadingDemo}
                onClick={() => void handleTriggerDemoData()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-50 cursor-pointer"
              >
                <Tractor className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{loadingDemo ? xt.loadingDemoData : xt.loadDemoDataBtn}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((b, index) => {
            const meta = statusMeta(b.status);
            const StatusIcon = meta.icon;
            const canCancel = b.status === 'pending' || b.status === 'accepted';
            const canTrack = b.status === 'accepted' || b.status === 'active';
            const showProviderDetails =
              b.status === 'accepted' || b.status === 'active' || b.status === 'completed';
            const canReview = b.status === 'completed' && !b.hasReview;
            const unitLabel = t.priceUnits[b.priceUnit as keyof typeof t.priceUnits] ?? b.priceUnit;

            const isMapOpen = expandedMapIds[b.id] ?? (canTrack && index === 0);
            const fallbackCoords = getFallbackTrackingCoords(b);
            const liveTrack = trackingByBooking[b.id];
            const providerLat = liveTrack?.providerLat ?? fallbackCoords.providerLat;
            const providerLng = liveTrack?.providerLng ?? fallbackCoords.providerLng;
            const farmerLat = liveTrack?.farmerLat ?? fallbackCoords.farmerLat;
            const farmerLng = liveTrack?.farmerLng ?? fallbackCoords.farmerLng;

            return (
              <div
                key={b.id}
                className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${meta.cls}`}>
                        <StatusIcon className="w-4 h-4" />
                        <span>{meta.label}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#4A5951] dark:text-[#9BB0A3]">·</span>
                      <span className="text-[#4A5951] dark:text-[#9BB0A3]">
                        {b.categoryName}
                        {b.serviceType &&
                        b.serviceType !== 'other' &&
                        b.serviceType.toLowerCase() !== b.categoryName.toLowerCase()
                          ? ` (${b.serviceType})`
                          : ''}
                      </span>
                      <span aria-hidden="true" className="text-[#4A5951] dark:text-[#9BB0A3]">·</span>
                      <span className="font-mono-num text-[#4A5951] dark:text-[#9BB0A3]">
                        {xt.bookingIdLabel}: {b.id}
                      </span>
                    </div>

                    <h2 className="text-base font-semibold text-[#111C16] dark:text-[#EDF5EF]">{b.serviceTitle}</h2>
                    {b.equipmentDetails && (
                      <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{b.equipmentDetails}</p>
                    )}

                    {(() => {
                      const detailEntries = formatBookingDetailsEntries(b);
                      if (detailEntries.length === 0) return null;
                      return (
                        <div className="flex flex-wrap gap-1.5">
                          {detailEntries.map((entry) => (
                            <span
                              key={entry.label}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[11px] text-[#111C16] dark:text-[#EDF5EF]"
                            >
                              <span className="text-[#4A5951] dark:text-[#9BB0A3]">{entry.label}:</span>
                              <strong className="font-semibold">{entry.value}</strong>
                            </span>
                          ))}
                        </div>
                      );
                    })()}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                      <span>
                        {t.providerView.farmerLabel}:{' '}
                        <strong className="text-[#111C16] dark:text-[#EDF5EF]">{b.farmerName}</strong>
                        {b.farmerPhone && b.farmerPhone !== 'Not provided' && (
                          <span className="font-mono-num"> · {b.farmerPhone}</span>
                        )}
                      </span>
                      <span>
                        {t.bookingModal.provider}:{' '}
                        <strong className="text-[#111C16] dark:text-[#EDF5EF]">{b.providerName}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span className="font-mono-num">{b.scheduledDate}</span>
                        <span>({b.scheduledTime})</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{b.serviceLocation}</span>
                        {b.locationPermissionGranted === true &&
                        typeof b.farmerLat === 'number' &&
                        typeof b.farmerLng === 'number' ? (
                          <span className="inline-flex items-center gap-1 font-mono-num text-emerald-800 dark:text-emerald-300">
                            <ShieldCheck className="w-3 h-3" />
                            ({b.farmerLat.toFixed(4)}, {b.farmerLng.toFixed(4)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#4A5951] dark:text-[#9BB0A3]">
                            <Lock className="w-3 h-3" />
                            (GPS private)
                          </span>
                        )}
                      </span>
                    </div>

                    {b.status === 'rejected' && b.rejectionReason && (
                      <p className="text-xs font-medium text-red-700 dark:text-red-400">
                        {xt.rejectedReasonPrefix}: {b.rejectionReason}
                      </p>
                    )}

                    {renderProgress(meta.step)}
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#E2E8E4] dark:border-[#26362C]">
                    <div className="text-left lg:text-right">
                      <div className="font-mono-num text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">
                        {b.totalAmount > 0 ? `₹${b.totalAmount.toLocaleString('en-IN')}` : xt.priceOnRequestLabel}
                      </div>
                      <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3] tabular-nums">
                        {b.unitPrice > 0 ? `${b.quantity} ${unitLabel} × ₹${b.unitPrice.toLocaleString('en-IN')} · ` : `${b.quantity} ${unitLabel} · `}
                        {b.paymentStatus === 'paid_test'
                          ? t.bookingsView.paidOnlineLabel
                          : b.paymentStatus === 'refunded'
                            ? t.bookingsView.refundedLabel
                            : t.bookingsView.payOnSpotLabel}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canTrack && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMapIds((prev) => ({ ...prev, [b.id]: !isMapOpen }))
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                        >
                          <MapIcon className="w-3.5 h-3.5" />
                          <span>{isMapOpen ? t.mapTracking.hideMap : t.mapTracking.trackOnMap}</span>
                        </button>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          disabled={busyId === b.id}
                          onClick={() => handleCancel(b)}
                          className="px-4 py-2 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-red-700 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer"
                        >
                          {busyId === b.id ? t.bookingsView.cancelling : t.bookingsView.cancelBooking}
                        </button>
                      )}

                      {canReview && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget(b);
                            setReviewError(null);
                            setRating(5);
                            setComment('');
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 fill-white" />
                          <span>{t.bookingsView.rateReview}</span>
                        </button>
                      )}

                      {b.status === 'completed' && b.hasReview && (
                        <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                          {t.bookingsView.reviewSubmitted}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Assigned Service Provider Confirmation & Contact Details */}
                {showProviderDetails && (
                  <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {b.providerPhotoUrl ? (
                        <img
                          src={b.providerPhotoUrl}
                          alt={b.providerName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover border border-[#E2E8E4] dark:border-[#26362C]"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-emerald-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                          {b.providerName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{xt.providerContactTitle}</span>
                        </div>
                        <div className="text-sm font-bold text-[#111C16] dark:text-[#EDF5EF]">{b.providerName}</div>
                        <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3] font-mono-num">
                          {b.providerPhone || t.profileModal.notProvided}
                        </div>
                      </div>
                    </div>

                    {b.providerPhone && (
                      <a
                        href={`tel:${b.providerPhone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white dark:bg-[#131D17] border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-300 rounded-lg hover:bg-emerald-50 dark:hover:bg-[#1E2E24]"
                      >
                        <Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>{xt.callProvider}</span>
                      </a>
                    )}
                  </div>
                )}

                {/* Live Google Map Provider Tracker */}
                {canTrack && isMapOpen && (
                  <div className="pt-4 border-t border-[#E2E8E4] dark:border-[#26362C] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                        {t.mapTracking.liveTrackingTitle}
                      </h3>
                      <button
                        type="button"
                        disabled={gpsBusyId === b.id}
                        onClick={() => handleUseMyFieldGps(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2E24] disabled:opacity-50 cursor-pointer"
                      >
                        <LocateFixed className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>{t.mapTracking.useFieldGps}</span>
                      </button>
                    </div>

                    <BookingLiveTrackerMap
                      t={t}
                      providerLat={providerLat}
                      providerLng={providerLng}
                      farmerLat={farmerLat}
                      farmerLng={farmerLng}
                      providerName={b.providerName}
                      serviceTitle={b.serviceTitle}
                      farmerLocationLabel={b.serviceLocation}
                      sharingActive={Boolean(liveTrack?.sharingActive)}
                      statusNote={liveTrack?.statusNote}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Rating & Review Modal */}
      {reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleReviewSubmit}
            className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">{t.bookingsView.rateReview}</h3>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="p-1 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">
              <strong className="text-[#111C16] dark:text-[#EDF5EF]">{reviewTarget.providerName}</strong> ({reviewTarget.serviceTitle})
            </p>

            {reviewError && (
              <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200 rounded-lg">
                {reviewError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1.5">
                {t.bookingsView.ratingLabel}
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className={`p-2 rounded-lg border cursor-pointer ${
                      rating >= star
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
                        : 'border-[#E2E8E4] dark:border-[#26362C] text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${rating >= star ? 'fill-amber-500' : ''}`} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
                  {t.bookingsView.reviewLabel}
                </label>
                <VoiceMicButton
                  compact
                  language={language}
                  currentValue={comment}
                  onTextChange={setComment}
                  maxLength={600}
                />
              </div>
              <textarea
                required
                minLength={5}
                maxLength={600}
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t.bookingsView.reviewPlaceholder}
                className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-3.5 py-2 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer"
              >
                {t.bookingsView.cancelLabel}
              </button>
              <button
                type="submit"
                disabled={busyId === reviewTarget.id}
                className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {busyId === reviewTarget.id ? t.bookingsView.savingLabel : t.bookingsView.submitLabel}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
