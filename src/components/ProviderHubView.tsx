import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Globe,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_FORM_CONFIGS,
  GENERATED_IMAGE_MAP,
  LOCATION_HUBS,
} from '../data/catalog';
import { LANGUAGE_LABELS, TranslationBundle } from '../data/i18n';
import {
  getHubCoordsForLocation,
  subscribeToBookingTracking,
  upsertProviderTracking,
} from '../services/firestoreService';
import {
  Booking,
  BookingStatus,
  LiveTracking,
  PreferredLanguage,
  PriceUnit,
  ServiceCategory,
  ServiceListing,
  UserProfile,
} from '../types/marketplace';
import { ServiceImage } from './ServiceImage';

interface ProviderHubViewProps {
  t: TranslationBundle;
  language: PreferredLanguage;
  onChangeLanguage: (lang: PreferredLanguage) => void;
  profile: UserProfile | null;
  categories: ServiceCategory[];
  myServices: ServiceListing[];
  incomingBookings: Booking[];
  onOpenProfileModal: () => void;
  onSaveService: (params: {
    existing?: ServiceListing | null;
    categoryId: string;
    categoryName: string;
    subcategory: string;
    title: string;
    description: string;
    price: number;
    priceUnit: PriceUnit;
    location: string;
    district: string;
    lat: number;
    lng: number;
    equipmentDetails: string;
    licenceInfo: string;
    imageKey: string;
    isAvailable: boolean;
  }) => Promise<void>;
  onToggleAvailability: (svc: ServiceListing) => Promise<void>;
  onDeleteService: (svc: ServiceListing) => Promise<void>;
  onUpdateBookingStatus: (booking: Booking, nextStatus: BookingStatus) => Promise<void>;
}

const PRICE_UNITS: PriceUnit[] = [
  'hour',
  'acre',
  'day',
  'trip',
  'quintal',
  'kg',
  'sample',
  'fixed',
];

export function ProviderHubView({
  t,
  language,
  onChangeLanguage,
  profile,
  categories,
  myServices,
  incomingBookings,
  onOpenProfileModal,
  onSaveService,
  onToggleAvailability,
  onDeleteService,
  onUpdateBookingStatus,
}: ProviderHubViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ServiceListing | null>(null);

  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'tractor');
  const formConfig = CATEGORY_FORM_CONFIGS[categoryId] ?? CATEGORY_FORM_CONFIGS.tractor;
  const localizedSubcategories =
    t.providerForm.localizedSubcategories[categoryId] ?? formConfig.subcategories;
  const localizedSpec =
    t.providerForm.localizedSpecs[categoryId] ?? {
      specLabel: formConfig.specLabel,
      specPlaceholder: formConfig.specPlaceholder,
    };

  const [subcategoryIndex, setSubcategoryIndex] = useState(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState(1100);
  const [priceUnit, setPriceUnit] = useState<PriceUnit>(formConfig.defaultUnit);
  const [hubName, setHubName] = useState(LOCATION_HUBS[0].name);
  const [equipmentDetails, setEquipmentDetails] = useState('');
  const [imageKey, setImageKey] = useState(formConfig.defaultImageKey);
  const [isAvailable, setIsAvailable] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyTrackingId, setBusyTrackingId] = useState<string | null>(null);
  const [bookingFilter, setBookingFilter] = useState<'open' | 'completed'>('open');
  const [bookingActionBanner, setBookingActionBanner] = useState<string | null>(null);
  const [bookingActionError, setBookingActionError] = useState<string | null>(null);
  const [trackingByBooking, setTrackingByBooking] = useState<Record<string, LiveTracking | null>>({});

  const pendingBookings = useMemo(
    () => incomingBookings.filter((b) => b.status === 'pending'),
    [incomingBookings],
  );
  const activeBookings = useMemo(
    () => incomingBookings.filter((b) => b.status === 'accepted' || b.status === 'active'),
    [incomingBookings],
  );
  const completedBookings = useMemo(
    () => incomingBookings.filter((b) => b.status === 'completed'),
    [incomingBookings],
  );
  const openTabBookings = useMemo(
    () => incomingBookings.filter((b) => ['pending', 'accepted', 'active'].includes(b.status)),
    [incomingBookings],
  );
  const historyTabBookings = useMemo(
    () => incomingBookings.filter((b) => ['completed', 'rejected', 'cancelled'].includes(b.status)),
    [incomingBookings],
  );

  const totalEarnings = useMemo(
    () => completedBookings.reduce((sum, b) => sum + b.totalAmount, 0),
    [completedBookings],
  );

  // Subscribe to live tracking state for accepted/active jobs
  useEffect(() => {
    if (activeBookings.length === 0) return;
    const unsubs = activeBookings.map((b) =>
      subscribeToBookingTracking(b.id, (data) => {
        setTrackingByBooking((prev) => ({ ...prev, [b.id]: data }));
      }),
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [activeBookings]);

  const selectedSubcategoryText =
    localizedSubcategories[subcategoryIndex] ??
    localizedSubcategories[0] ??
    formConfig.subcategories[0] ??
    'General';

  const openAddForm = () => {
    const defaultCat = categories[0]?.id ?? 'tractor';
    const cfg = CATEGORY_FORM_CONFIGS[defaultCat] ?? CATEGORY_FORM_CONFIGS.tractor;
    setEditing(null);
    setCategoryId(defaultCat);
    setSubcategoryIndex(0);
    setTitle(t.shortServiceNames[defaultCat] ?? '');
    setDescription('');
    setPrice(1000);
    setPriceUnit(cfg.defaultUnit);
    setHubName(
      LOCATION_HUBS.find((h) => h.district === profile?.district)?.name ?? LOCATION_HUBS[0].name,
    );
    setEquipmentDetails('');
    setImageKey(cfg.defaultImageKey);
    setIsAvailable(true);
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (svc: ServiceListing) => {
    const cfg = CATEGORY_FORM_CONFIGS[svc.categoryId] ?? CATEGORY_FORM_CONFIGS.tractor;
    const locSubs = t.providerForm.localizedSubcategories[svc.categoryId] ?? cfg.subcategories;
    const matchedIdx = Math.max(
      0,
      locSubs.findIndex((s) => s === svc.subcategory),
      cfg.subcategories.findIndex((s) => s === svc.subcategory),
    );
    setEditing(svc);
    setCategoryId(svc.categoryId);
    setSubcategoryIndex(matchedIdx);
    setTitle(svc.title);
    setDescription(svc.description);
    setPrice(svc.price);
    setPriceUnit(svc.priceUnit);
    setHubName(
      LOCATION_HUBS.find((h) => h.district === svc.district)?.name ?? LOCATION_HUBS[0].name,
    );
    setEquipmentDetails(svc.equipmentDetails);
    setImageKey(svc.imageKey);
    setIsAvailable(svc.isAvailable);
    setFormError(null);
    setShowForm(true);
  };

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    const cfg = CATEGORY_FORM_CONFIGS[nextCatId] ?? CATEGORY_FORM_CONFIGS.tractor;
    setSubcategoryIndex(0);
    if (!editing) {
      setTitle(t.shortServiceNames[nextCatId] ?? '');
    }
    setPriceUnit(cfg.defaultUnit);
    setImageKey(cfg.defaultImageKey);
  };

  const handleSubmitService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const cat = categories.find((c) => c.id === categoryId);
      const hub = LOCATION_HUBS.find((h) => h.name === hubName) ?? LOCATION_HUBS[0];
      const canonicalSubcategory =
        formConfig.subcategories[subcategoryIndex] ?? selectedSubcategoryText;
      await onSaveService({
        existing: editing,
        categoryId,
        categoryName: cat?.name ?? categoryId,
        subcategory: canonicalSubcategory,
        title: title.trim() || (t.shortServiceNames[categoryId] ?? 'Service'),
        description,
        price,
        priceUnit,
        location: hub.name,
        district: hub.district,
        lat: hub.lat,
        lng: hub.lng,
        equipmentDetails: equipmentDetails.trim(),
        licenceInfo: editing?.licenceInfo ?? '',
        imageKey,
        isAvailable,
      });
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save service.');
    } finally {
      setSaving(false);
    }
  };

  const handleBookingAction = async (b: Booking, nextStatus: BookingStatus) => {
    setBusyBookingId(b.id);
    setBookingActionBanner(null);
    setBookingActionError(null);
    try {
      await onUpdateBookingStatus(b, nextStatus);
      const labelMap: Record<BookingStatus, string> = {
        pending: t.bookingsView.statusPending,
        accepted: t.providerView.acceptedMsg,
        rejected: t.providerView.declinedMsg,
        active: t.providerView.startedMsg,
        completed: t.providerView.completedMsg,
        cancelled: t.bookingsView.statusCancelled,
      };
      setBookingActionBanner(labelMap[nextStatus]);
      if (nextStatus === 'completed' || nextStatus === 'rejected') {
        setBookingFilter('completed');
      }
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to update booking status.');
    } finally {
      setBusyBookingId(null);
    }
  };

  const getInitialCoordsForBooking = (b: Booking) => {
    const matchedSvc = myServices.find((s) => s.id === b.serviceId);
    const providerHub = getHubCoordsForLocation(profile?.district || profile?.location);
    const farmerCoords = getHubCoordsForLocation(b.serviceLocation);
    const baseProviderLat = matchedSvc?.lat ?? providerHub.lat;
    const baseProviderLng = matchedSvc?.lng ?? providerHub.lng;
    const existing = trackingByBooking[b.id];
    // Offset slightly if identical so a distinct route renders smoothly
    const sameSpot =
      Math.abs(baseProviderLat - farmerCoords.lat) < 0.002 &&
      Math.abs(baseProviderLng - farmerCoords.lng) < 0.002;
    return {
      providerLat: existing?.providerLat ?? (sameSpot ? baseProviderLat + 0.035 : baseProviderLat),
      providerLng: existing?.providerLng ?? (sameSpot ? baseProviderLng + 0.035 : baseProviderLng),
      farmerLat: existing?.farmerLat ?? farmerCoords.lat,
      farmerLng: existing?.farmerLng ?? farmerCoords.lng,
    };
  };

  const handleShareLiveGps = async (b: Booking) => {
    setBusyTrackingId(b.id);
    setBookingActionError(null);
    const fallback = getInitialCoordsForBooking(b);

    const writeCoords = async (lat: number, lng: number) => {
      try {
        await upsertProviderTracking({
          booking: b,
          providerLat: lat,
          providerLng: lng,
          farmerLat: fallback.farmerLat,
          farmerLng: fallback.farmerLng,
          sharingActive: true,
          statusNote: t.mapTracking.gpsUpdatedNote,
        });
        setBookingActionBanner(`${t.mapTracking.sharingGpsNow} (${b.serviceTitle})`);
      } catch (err) {
        setBookingActionError(err instanceof Error ? err.message : 'Unable to share location.');
      } finally {
        setBusyTrackingId(null);
      }
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void writeCoords(pos.coords.latitude, pos.coords.longitude);
        },
        () => {
          void writeCoords(fallback.providerLat, fallback.providerLng);
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 10000 },
      );
    } else {
      await writeCoords(fallback.providerLat, fallback.providerLng);
    }
  };

  const handleMoveCloserDemo = async (b: Booking) => {
    setBusyTrackingId(b.id);
    setBookingActionError(null);
    try {
      const coords = getInitialCoordsForBooking(b);
      const nextLat = coords.providerLat + (coords.farmerLat - coords.providerLat) * 0.35;
      const nextLng = coords.providerLng + (coords.farmerLng - coords.providerLng) * 0.35;
      await upsertProviderTracking({
        booking: b,
        providerLat: nextLat,
        providerLng: nextLng,
        farmerLat: coords.farmerLat,
        farmerLng: coords.farmerLng,
        sharingActive: true,
        statusNote: t.mapTracking.movedCloserNote,
      });
      setBookingActionBanner(`${t.mapTracking.movedCloserNote} (${b.serviceTitle})`);
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to update location.');
    } finally {
      setBusyTrackingId(null);
    }
  };

  const handleStopSharing = async (b: Booking) => {
    setBusyTrackingId(b.id);
    setBookingActionError(null);
    try {
      const coords = getInitialCoordsForBooking(b);
      await upsertProviderTracking({
        booking: b,
        providerLat: coords.providerLat,
        providerLng: coords.providerLng,
        farmerLat: coords.farmerLat,
        farmerLng: coords.farmerLng,
        sharingActive: false,
        statusNote: t.mapTracking.stoppedSharingNote,
      });
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to stop sharing.');
    } finally {
      setBusyTrackingId(null);
    }
  };

  const getLocalizedBookingStatus = (status: BookingStatus) => {
    switch (status) {
      case 'pending':
        return t.bookingsView.statusPending;
      case 'accepted':
        return t.bookingsView.statusAccepted;
      case 'active':
        return t.bookingsView.statusActive;
      case 'completed':
        return t.bookingsView.statusCompleted;
      case 'rejected':
        return t.bookingsView.statusRejected;
      case 'cancelled':
        return t.bookingsView.statusCancelled;
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Clean Provider Header */}
      <div className="bg-white border border-[#E2E8E4] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="text-xs font-semibold text-emerald-800">
            {profile
              ? `${t.marketplace.welcomeBack}, ${profile.displayName} · ${t.providerView.hubLabel}`
              : t.providerView.hubLabel}
          </div>
          <h1 className="text-2xl font-bold text-[#111C16] mt-1">
            {profile?.businessName || profile?.displayName || t.providerView.hubLabel}
          </h1>
          <p className="text-sm text-[#4A5951] mt-1">
            {t.providerView.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="flex items-center gap-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg px-3 py-2 text-sm">
            <Globe className="w-4 h-4 text-emerald-700 shrink-0" />
            <select
              aria-label="Select provider dashboard language"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as PreferredLanguage)}
              className="bg-transparent text-[#111C16] font-medium focus:outline-none cursor-pointer"
            >
              {(Object.keys(LANGUAGE_LABELS) as PreferredLanguage[]).map((langKey) => (
                <option key={langKey} value={langKey}>
                  {LANGUAGE_LABELS[langKey]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="px-4 py-2 text-sm font-medium bg-white border border-[#E2E8E4] text-[#111C16] rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            {t.providerView.editProfile}
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.providerView.addService}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8E4] rounded-xl p-5">
          <div className="text-xs text-[#4A5951]">{t.providerView.activeListings}</div>
          <div className="font-mono-num text-2xl font-bold text-[#111C16] mt-1">
            {myServices.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E4] rounded-xl p-5">
          <div className="text-xs text-[#4A5951]">{t.providerView.pendingRequests}</div>
          <div className="font-mono-num text-2xl font-bold text-amber-700 mt-1">
            {pendingBookings.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E4] rounded-xl p-5">
          <div className="text-xs text-[#4A5951]">{t.providerView.upcomingJobs}</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-700 mt-1">
            {activeBookings.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E4] rounded-xl p-5">
          <div className="text-xs text-[#4A5951]">{t.providerView.completedEarnings}</div>
          <div className="font-mono-num text-2xl font-bold text-[#111C16] mt-1">
            ₹{totalEarnings.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Incoming Booking Requests & Active Jobs */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#111C16]">
            {t.providerView.requestsTitle} ({incomingBookings.length})
          </h2>
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E8E4] rounded-lg self-start">
            <button
              type="button"
              onClick={() => setBookingFilter('open')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                bookingFilter === 'open'
                  ? 'bg-emerald-700 text-white'
                  : 'text-[#4A5951] hover:text-[#111C16]'
              }`}
            >
              {t.providerView.activeTab} ({openTabBookings.length})
            </button>
            <button
              type="button"
              onClick={() => setBookingFilter('completed')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                bookingFilter === 'completed'
                  ? 'bg-emerald-700 text-white'
                  : 'text-[#4A5951] hover:text-[#111C16]'
              }`}
            >
              {t.providerView.completedTab} ({historyTabBookings.length})
            </button>
          </div>
        </div>

        {bookingActionBanner && (
          <div className="p-3 bg-emerald-50 border border-emerald-700/30 rounded-xl text-xs font-medium text-emerald-900">
            {bookingActionBanner}
          </div>
        )}
        {bookingActionError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-800">
            {bookingActionError}
          </div>
        )}

        {(bookingFilter === 'open' ? openTabBookings : historyTabBookings).length === 0 ? (
          <div className="bg-white border border-[#E2E8E4] rounded-xl p-8 text-center text-sm text-[#4A5951]">
            {bookingFilter === 'open'
              ? t.providerView.noActiveRequests
              : t.providerView.noCompletedJobs}
          </div>
        ) : (
          <div className="space-y-3">
            {(bookingFilter === 'open' ? openTabBookings : historyTabBookings).map((b) => {
              const unitLabel = t.priceUnits[b.priceUnit as keyof typeof t.priceUnits] ?? b.priceUnit;
              const liveTrack = trackingByBooking[b.id];
              const isSharing = Boolean(liveTrack?.sharingActive);
              const showLocationTools = b.status === 'accepted' || b.status === 'active';

              return (
                <div
                  key={b.id}
                  className="bg-white border border-[#E2E8E4] rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-emerald-800">
                          {getLocalizedBookingStatus(b.status)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#4A5951]">{b.categoryName}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#111C16]">{b.serviceTitle}</h3>
                      <div className="text-xs text-[#4A5951] flex flex-wrap gap-x-4 gap-y-1">
                        <span>
                          {t.providerView.farmerLabel}:{' '}
                          <strong className="text-[#111C16]">{b.farmerName}</strong> ({b.farmerPhone})
                        </span>
                        <span>
                          {t.providerView.dateLabel}:{' '}
                          <strong className="font-mono-num text-[#111C16]">{b.scheduledDate}</strong> ({b.scheduledTime})
                        </span>
                        <span>
                          {t.providerView.locationLabel}: {b.serviceLocation}
                        </span>
                      </div>
                      {b.notes && (
                        <p className="text-xs text-[#4A5951] italic">
                          {t.providerView.noteLabel}: {b.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 shrink-0">
                      <div className="text-left lg:text-right">
                        <div className="font-mono-num text-base font-bold text-[#111C16]">
                          ₹{b.totalAmount.toLocaleString('en-IN')}
                        </div>
                        <div className="text-xs text-[#4A5951] tabular-nums">
                          {b.quantity} {unitLabel} ·{' '}
                          {b.paymentStatus === 'paid_test'
                            ? t.providerView.prepaidLabel
                            : b.paymentStatus === 'refunded'
                              ? t.bookingsView.refundedLabel
                              : t.bookingsView.payOnSpotLabel}
                        </div>
                      </div>

                      {b.status === 'pending' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyBookingId === b.id}
                            onClick={() => handleBookingAction(b, 'rejected')}
                            className="px-3.5 py-2 text-xs font-medium border border-[#E2E8E4] text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                          >
                            {t.providerView.reject}
                          </button>
                          <button
                            type="button"
                            disabled={busyBookingId === b.id}
                            onClick={() => handleBookingAction(b, 'accepted')}
                            className="px-3.5 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                          >
                            {t.providerView.accept}
                          </button>
                        </div>
                      )}

                      {b.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={busyBookingId === b.id}
                          onClick={() => handleBookingAction(b, 'active')}
                          className="px-3.5 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          {t.providerView.startService}
                        </button>
                      )}

                      {(b.status === 'accepted' || b.status === 'active') && (
                        <button
                          type="button"
                          disabled={busyBookingId === b.id}
                          onClick={() => handleBookingAction(b, 'completed')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111C16] text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.providerView.markCompleted}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Simple 1-Tap Live Location Toggle for Active/Accepted Jobs */}
                  {showLocationTools && (
                    <div className="pt-3 border-t border-[#E2E8E4] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#111C16]">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isSharing ? 'bg-emerald-600 animate-pulse' : 'bg-slate-400'
                          }`}
                        />
                        <span>
                          {isSharing ? t.mapTracking.providerSharingActive : t.mapTracking.liveTrackingTitle}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyTrackingId === b.id}
                          onClick={() => (isSharing ? handleStopSharing(b) : handleShareLiveGps(b))}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer ${
                            isSharing
                              ? 'bg-emerald-50 border border-emerald-700/40 text-emerald-900 hover:bg-emerald-100'
                              : 'bg-emerald-700 text-white hover:bg-emerald-800'
                          }`}
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{isSharing ? t.mapTracking.sharingGpsNow : t.mapTracking.shareMyGps}</span>
                        </button>

                        {isSharing && (
                          <button
                            type="button"
                            disabled={busyTrackingId === b.id}
                            onClick={() => handleMoveCloserDemo(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-[#E2E8E4] text-[#4A5951] rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                          >
                            <Navigation className="w-3 h-3 text-emerald-700" />
                            <span>{t.mapTracking.moveCloserDemo}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* My Listed Services */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#111C16]">
          {t.providerView.myListingsTitle} ({myServices.length})
        </h2>

        {myServices.length === 0 ? (
          <div className="bg-white border border-[#E2E8E4] rounded-xl p-10 text-center">
            <p className="text-sm font-semibold text-[#111C16]">{t.providerView.noServicesYet}</p>
            <p className="text-xs text-[#4A5951] mt-1">{t.providerView.noServicesHint}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {myServices.map((svc) => {
              const catLabel = t.categories[svc.categoryId] ?? svc.categoryName;
              const unitLabel = t.priceUnits[svc.priceUnit] ?? svc.priceUnit;
              return (
                <div
                  key={svc.id}
                  className="bg-white border border-[#E2E8E4] rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[4/3] bg-slate-100">
                      <ServiceImage
                        imageKey={svc.imageKey}
                        title={svc.title}
                        categoryName={catLabel}
                        categoryId={svc.categoryId}
                      />
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="text-xs text-[#4A5951]">
                        {catLabel} · {svc.district} ·{' '}
                        {svc.isActive
                          ? t.providerView.activeListingStatus
                          : t.providerView.suspendedListingStatus}
                      </div>
                      <h3 className="text-base font-semibold text-[#111C16]">{svc.title}</h3>
                      <div className="font-mono-num text-sm font-bold text-[#111C16]">
                        ₹{svc.price.toLocaleString('en-IN')} / {unitLabel}
                      </div>
                      <p className="text-xs text-[#4A5951] line-clamp-2">{svc.equipmentDetails}</p>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#E2E8E4] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleAvailability(svc)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        svc.isAvailable
                          ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900'
                          : 'border-[#E2E8E4] bg-slate-50 text-[#4A5951]'
                      }`}
                    >
                      {svc.isAvailable
                        ? t.providerView.availableStatus
                        : t.providerView.busyStatus}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditForm(svc)}
                        aria-label="Edit service"
                        className="p-2 text-[#4A5951] hover:text-[#111C16] border border-[#E2E8E4] rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteService(svc)}
                        aria-label="Delete service"
                        className="p-2 text-red-700 hover:bg-red-50 border border-[#E2E8E4] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Service Modal (Fully Translated + Common Words) */}
      {showForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitService}
            className="bg-white border border-[#E2E8E4] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E4]">
              <div>
                <h3 className="text-lg font-bold text-[#111C16]">
                  {editing ? t.providerForm.editTitle : t.providerForm.addTitle}
                </h3>
                <p className="text-xs text-[#4A5951] mt-0.5">
                  {t.providerForm.formSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1.5 text-[#4A5951] hover:text-[#111C16] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.providerForm.categoryLabel}
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {t.categories[cat.id] ?? cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.providerForm.subcategoryLabel}
                </label>
                <select
                  value={subcategoryIndex}
                  onChange={(e) => setSubcategoryIndex(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm"
                >
                  {localizedSubcategories.map((sub, idx) => (
                    <option key={sub} value={idx}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111C16] mb-1">
                {t.providerForm.listingTitleLabel}
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.providerForm.listingTitlePlaceholder}
                className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.providerForm.priceLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={price}
                  onChange={(e) => setPrice(Math.max(1, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.providerForm.unitLabel}
                </label>
                <select
                  value={priceUnit}
                  onChange={(e) => setPriceUnit(e.target.value as PriceUnit)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm"
                >
                  {PRICE_UNITS.map((unitKey) => (
                    <option key={unitKey} value={unitKey}>
                      {t.providerForm.perUnitLabels[unitKey]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.providerForm.locationHubLabel}
                </label>
                <select
                  value={hubName}
                  onChange={(e) => setHubName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm"
                >
                  {LOCATION_HUBS.map((h) => (
                    <option key={h.name} value={h.name}>
                      {h.name} ({h.district})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111C16] mb-1">
                {localizedSpec.specLabel}
              </label>
              <input
                type="text"
                maxLength={300}
                value={equipmentDetails}
                onChange={(e) => setEquipmentDetails(e.target.value)}
                placeholder={localizedSpec.specPlaceholder}
                className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111C16] mb-1">
                {t.providerForm.descriptionLabel}
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.providerForm.descriptionPlaceholder}
                className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111C16] mb-1">
                {t.providerForm.visualLabel}
              </label>
              <select
                value={imageKey}
                onChange={(e) => setImageKey(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm"
              >
                {Object.entries(GENERATED_IMAGE_MAP).map(([k, v]) => (
                  <option key={k} value={k}>
                    {t.providerForm.visualLabels[k] ?? v.label}
                  </option>
                ))}
                <option value="svg_seeds">{t.providerForm.visualLabels.svg_seeds}</option>
                <option value="svg_crops">{t.providerForm.visualLabels.svg_crops}</option>
                <option value="svg_cattle">{t.providerForm.visualLabels.svg_cattle}</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#111C16] cursor-pointer">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>{t.providerForm.availableCheckbox}</span>
            </label>

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E2E8E4]">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium border border-[#E2E8E4] rounded-lg cursor-pointer"
              >
                {t.providerForm.cancelButton}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? t.providerForm.savingButton
                  : editing
                    ? t.providerForm.saveChangesButton
                    : t.providerForm.publishButton}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
