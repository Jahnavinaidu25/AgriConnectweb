import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Columns3,
  Flag,
  Globe,
  LayoutList,
  Map as MapIcon,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { LOCATION_HUBS, LocationHub, haversineKm } from '../data/catalog';
import { LANGUAGE_LABELS, TranslationBundle } from '../data/i18n';
import {
  AppNotification,
  PreferredLanguage,
  Review,
  ServiceCategory,
  ServiceListing,
  UserPrivateInfo,
  UserProfile,
} from '../types/marketplace';
import { MarketplaceServicesMap } from './LiveTrackingMap';
import { ServiceImage } from './ServiceImage';
import { WeatherWidget } from './WeatherWidget';

interface MarketplaceViewProps {
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  isAdmin: boolean;
  language: PreferredLanguage;
  onChangeLanguage: (lang: PreferredLanguage) => void;
  t: TranslationBundle;
  categories: ServiceCategory[];
  services: ServiceListing[];
  usingFallbackCatalog: boolean;
  reviews: Review[];
  notifications: AppNotification[];
  selectedHub: LocationHub;
  onSelectHub: (hub: LocationHub) => void;
  onOpenNotifications: () => void;
  onRequireSignIn: () => void;
  onSeedCatalog: () => Promise<void>;
  onCreateBooking: (params: {
    service: ServiceListing;
    scheduledDate: string;
    scheduledTime: string;
    serviceLocation: string;
    quantity: number;
    notes: string;
    payNowTestMode: boolean;
  }) => Promise<void>;
  onSubmitReport: (params: {
    targetType: 'service' | 'provider' | 'booking';
    targetId: string;
    reason: string;
  }) => Promise<void>;
  onViewBookings: () => void;
}

export function MarketplaceView({
  user,
  profile,
  privateInfo,
  isAdmin,
  language,
  onChangeLanguage,
  t,
  categories,
  services,
  usingFallbackCatalog,
  reviews,
  notifications,
  selectedHub,
  onSelectHub,
  onOpenNotifications,
  onRequireSignIn,
  onSeedCatalog,
  onCreateBooking,
  onSubmitReport,
  onViewBookings,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [availableOnly, setAvailableOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'distance' | 'price_asc' | 'price_desc' | 'rating'>('distance');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [activeService, setActiveService] = useState<ServiceListing | null>(null);
  const [scheduledDate, setScheduledDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [timeHour, setTimeHour] = useState('07');
  const [timeMinute, setTimeMinute] = useState('00');
  const [timePeriod, setTimePeriod] = useState<'AM' | 'PM'>('AM');
  const [serviceLocation, setServiceLocation] = useState(
    profile?.location ? `${profile.location}, ${profile.district}` : selectedHub.name,
  );
  const [quantityText, setQuantityText] = useState('1');
  const [notes, setNotes] = useState('');
  const [payNowTestMode, setPayNowTestMode] = useState(false);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingBanner, setBookingBanner] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const parsedQuantity = Math.min(500, Math.max(1, parseInt(quantityText, 10) || 1));

  const [reportTarget, setReportTarget] = useState<ServiceListing | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const getSimpleCardTitle = (svc: ServiceListing) => {
    if (svc.id.startsWith('svc_') && t.shortServiceNames[svc.categoryId]) {
      return t.shortServiceNames[svc.categoryId];
    }
    return t.shortServiceNames[svc.categoryId] && svc.title.length > 26
      ? t.shortServiceNames[svc.categoryId]
      : svc.title;
  };

  const getCategoryLabel = (cat: ServiceCategory) =>
    t.categories[cat.id] ?? cat.name;

  const getUnitLabel = (unit: ServiceListing['priceUnit']) =>
    t.priceUnits[unit] ?? unit;

  const ratingsByService = useMemo(() => {
    const map: Record<string, { avg: number; count: number; items: Review[] }> = {};
    reviews.forEach((rev) => {
      if (!map[rev.serviceId]) {
        map[rev.serviceId] = { avg: 0, count: 0, items: [] };
      }
      map[rev.serviceId].items.push(rev);
      map[rev.serviceId].count += 1;
    });
    Object.keys(map).forEach((id) => {
      const sum = map[id].items.reduce((acc, r) => acc + r.rating, 0);
      map[id].avg = Math.round((sum / map[id].count) * 10) / 10;
    });
    return map;
  }, [reviews]);

  const enrichedServices = useMemo(() => {
    return services.map((svc) => {
      const distanceKm = haversineKm(selectedHub.lat, selectedHub.lng, svc.lat, svc.lng);
      const stats = ratingsByService[svc.id] ?? { avg: 0, count: 0, items: [] };
      return {
        ...svc,
        distanceKm,
        ratingAvg: stats.avg,
        reviewCount: stats.count,
        serviceReviews: stats.items,
      };
    });
  }, [services, selectedHub, ratingsByService]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedServices
      .filter((svc) => {
        if (selectedCategoryId !== 'all' && svc.categoryId !== selectedCategoryId) return false;
        if (districtFilter !== 'all' && svc.district !== districtFilter) return false;
        if (availableOnly && !svc.isAvailable) return false;
        if (q) {
          const shortTitle = getSimpleCardTitle(svc);
          const hay = `${svc.title} ${shortTitle} ${svc.categoryName} ${svc.subcategory} ${svc.providerName} ${svc.district}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
        return a.distanceKm - b.distanceKm;
      });
  }, [enrichedServices, selectedCategoryId, districtFilter, availableOnly, searchQuery, sortBy, t]);

  const compareServices = useMemo(
    () => enrichedServices.filter((s) => compareIds.includes(s.id)),
    [enrichedServices, compareIds],
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const openServiceDetail = (svc: ServiceListing) => {
    setActiveService(svc);
    setBookingError(null);
    setBookingBanner(null);
    setQuantityText('1');
    setPayNowTestMode(false);
    setServiceLocation(
      privateInfo?.address || (profile ? `${profile.location}, ${profile.district}` : selectedHub.name),
    );
  };

  const isSignedIn = Boolean(user || profile);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeService) return;
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    const parsedHour = Math.min(12, Math.max(1, parseInt(timeHour, 10) || 7));
    const parsedMin = Math.min(59, Math.max(0, parseInt(timeMinute, 10) || 0));
    const formattedTime = `${String(parsedHour).padStart(2, '0')}:${String(parsedMin).padStart(2, '0')} ${timePeriod}`;

    setBookingSubmitting(true);
    setBookingError(null);
    try {
      await onCreateBooking({
        service: activeService,
        scheduledDate,
        scheduledTime: formattedTime,
        serviceLocation,
        quantity: parsedQuantity,
        notes,
        payNowTestMode,
      });
      setBookingBanner(t.bookingModal.bookingSuccess);
      setNotes('');
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Unable to submit booking.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setReportSubmitting(true);
    try {
      await onSubmitReport({
        targetType: 'service',
        targetId: reportTarget.id,
        reason: reportReason,
      });
      setReportTarget(null);
      setReportReason('');
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleAdminSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCatalog();
    } finally {
      setSeeding(false);
    }
  };

  const activeServiceReviews = activeService ? ratingsByService[activeService.id]?.items ?? [] : [];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Workspace Toolbar: Welcome + Language + Location + Updates */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E2E8E4]">
        <div>
          <p className="text-xs font-medium text-[#4A5951]">
            {profile ? `${t.marketplace.welcomeBack}, ${profile.displayName}` : t.marketplace.marketplaceSubtitle}
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{selectedHub.district}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111C16] tracking-tight mt-1 text-balance">
            {t.marketplace.heroHeadline}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Direct Language Switcher on Main Dashboard */}
          <label className="flex items-center gap-2 bg-white border border-[#E2E8E4] rounded-lg px-3 py-2.5 text-sm min-h-[44px]">
            <Globe className="w-4 h-4 text-emerald-700 shrink-0" />
            <select
              aria-label="Select dashboard language"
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

          {/* Location Selector */}
          <label className="flex items-center gap-2 bg-white border border-[#E2E8E4] rounded-lg px-3 py-2.5 text-sm min-h-[44px]">
            <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
            <select
              aria-label="Select farming location"
              value={selectedHub.name}
              onChange={(e) => {
                const hub = LOCATION_HUBS.find((h) => h.name === e.target.value);
                if (hub) onSelectHub(hub);
              }}
              className="bg-transparent text-[#111C16] font-medium focus:outline-none cursor-pointer"
            >
              {LOCATION_HUBS.map((hub) => (
                <option key={hub.name} value={hub.name}>
                  {hub.name} ({hub.district})
                </option>
              ))}
            </select>
          </label>

          {isSignedIn && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] bg-white border border-[#E2E8E4] rounded-lg text-sm font-medium text-[#111C16] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-emerald-700" />
              <span>{t.marketplace.updates}</span>
              {unreadCount > 0 && (
                <span className="font-mono-num text-xs font-semibold text-emerald-800">
                  ({unreadCount})
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Hero Split Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E8E4] rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-emerald-800 tracking-wide mb-2">
              {t.marketplace.heroKicker}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#111C16] leading-tight text-balance max-w-xl">
              {t.marketplace.heroBadge}
            </h2>
            <p className="text-sm sm:text-base text-[#4A5951] mt-3 max-w-xl leading-relaxed">
              {t.marketplace.heroBody}
            </p>
          </div>

          <div className="mt-6 pt-6 border-t border-[#E2E8E4]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#4A5951] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.marketplace.searchPlaceholder}
                className="w-full pl-10 pr-4 py-3 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16] placeholder:text-[#4A5951]/70 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div className="grid grid-cols-3 gap-4 mt-5 text-sm">
              <div>
                <div className="font-mono-num text-lg font-bold text-[#111C16]">
                  {categories.length}
                </div>
                <div className="text-xs text-[#4A5951]">{t.marketplace.statCategories}</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-bold text-[#111C16]">12 hr</div>
                <div className="text-xs text-[#4A5951]">{t.marketplace.statResponse}</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-bold text-[#111C16]">
                  {services.filter((s) => s.providerVerified).length}
                </div>
                <div className="text-xs text-[#4A5951]">{t.marketplace.statVerified}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E2E8E4] min-h-[260px] bg-slate-100 relative">
          <img
            src="/src/assets/images/hero_agriconnect_tractor_1797010358042.jpg"
            alt="Modern agricultural tractor preparing farmland at dawn"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
            <p className="text-xs font-medium text-white/90">
              {selectedHub.district} · {t.marketplace.liveAvailability}
            </p>
            <p className="text-sm font-semibold mt-0.5">
              {t.marketplace.readyForScheduling}
            </p>
          </div>
        </div>
      </section>

      {/* Admin Starter Catalog Banner if empty */}
      {usingFallbackCatalog && isAdmin && (
        <div className="bg-white border border-emerald-700/30 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#111C16]">
              Publish the starter marketplace catalog to Firestore
            </p>
            <p className="text-xs text-[#4A5951] mt-1">
              Populate all 14 agricultural categories and 8 regional service listings so farmers can submit live bookings.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleAdminSeed}
            className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {seeding ? 'Publishing Catalog...' : 'Publish Starter Catalog'}
          </button>
        </div>
      )}

      {/* Real-time Weather Widget */}
      <WeatherWidget hub={selectedHub} t={t} />

      {/* 14 Categories Segmented Filter Grid */}
      <section aria-label="Agricultural service categories" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#111C16]">{t.marketplace.browseByCategory}</h2>
          <span className="text-xs text-[#4A5951] tabular-nums">
            {filteredServices.length} {t.marketplace.listingsShown}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('all')}
            className={`px-4 py-2.5 min-h-[42px] text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategoryId === 'all'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-[#4A5951] border-[#E2E8E4] hover:text-[#111C16] hover:border-slate-300'
            }`}
          >
            {t.marketplace.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`px-4 py-2.5 min-h-[42px] text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategoryId === cat.id
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-[#4A5951] border-[#E2E8E4] hover:text-[#111C16] hover:border-slate-300'
              }`}
            >
              {getCategoryLabel(cat)}
            </button>
          ))}
        </div>
      </section>

      {/* Filter, Sort & Price Comparison Bar */}
      <div className="bg-white border border-[#E2E8E4] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#4A5951]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t.marketplace.filters}</span>
          </div>

          <select
            aria-label="Filter by district"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-xs font-medium text-[#111C16]"
          >
            <option value="all">{t.marketplace.allDistricts}</option>
            {LOCATION_HUBS.map((h) => (
              <option key={h.district} value={h.district}>
                {h.district}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort services"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-xs font-medium text-[#111C16]"
          >
            <option value="distance">{t.marketplace.nearestFirst}</option>
            <option value="price_asc">{t.marketplace.priceLowHigh}</option>
            <option value="price_desc">{t.marketplace.priceHighLow}</option>
            <option value="rating">{t.marketplace.highestRated}</option>
          </select>

          <label className="flex items-center gap-2 text-xs font-medium text-[#111C16] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            <span>{t.marketplace.availableToday}</span>
          </label>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-emerald-700 text-white'
                  : 'text-[#4A5951] hover:text-[#111C16]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>{t.marketplace.listView}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-emerald-700 text-white'
                  : 'text-[#4A5951] hover:text-[#111C16]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{t.marketplace.mapView}</span>
            </button>
          </div>

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="flex items-center gap-2 px-3.5 py-2 bg-emerald-50 border border-emerald-700/30 text-emerald-900 rounded-lg text-xs font-semibold hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {t.marketplace.compare} ({compareIds.length}/3)
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Simple, Farmer-Friendly Service Cards Grid or Map */}
      {filteredServices.length === 0 ? (
        <div className="bg-white border border-[#E2E8E4] rounded-xl p-12 text-center">
          <p className="text-base font-semibold text-[#111C16]">{t.marketplace.noMatches}</p>
          <p className="text-sm text-[#4A5951] mt-1">{t.marketplace.noMatchesHint}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategoryId('all');
              setDistrictFilter('all');
              setSearchQuery('');
              setAvailableOnly(false);
            }}
            className="mt-4 px-5 py-2.5 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
          >
            {t.marketplace.resetFilters}
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <MarketplaceServicesMap
          t={t}
          hub={selectedHub}
          services={filteredServices.map((svc) => ({
            ...svc,
            displayTitle: getSimpleCardTitle(svc),
          }))}
          onSelectService={openServiceDetail}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((svc) => {
            const isCompared = compareIds.includes(svc.id);
            const simpleTitle = getSimpleCardTitle(svc);

            return (
              <article
                key={svc.id}
                className="bg-white border border-[#E2E8E4] rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => openServiceDetail(svc)}
                  className="text-left cursor-pointer focus:outline-none"
                >
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    <ServiceImage
                      imageKey={svc.imageKey}
                      title={simpleTitle}
                      categoryName={svc.categoryName}
                      categoryId={svc.categoryId}
                    />
                  </div>

                  <div className="p-5 pb-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-bold text-[#111C16] leading-tight">
                        {simpleTitle}
                      </h3>

                      {svc.reviewCount > 0 ? (
                        <div className="flex items-center gap-1 text-xs font-mono-num text-[#111C16] shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          <span>{svc.ratingAvg}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#4A5951] shrink-0">
                          {svc.isAvailable ? t.marketplace.available : t.marketplace.busy}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 text-sm text-[#4A5951]">
                      <span>{svc.district}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{svc.distanceKm} km</span>
                      {svc.providerVerified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{t.marketplace.verified}</span>
                          </span>
                        </>
                      )}
                    </div>

                    <div className="text-xs text-[#4A5951] truncate">
                      {svc.providerName}
                    </div>
                  </div>
                </button>

                <div className="px-5 py-4 border-t border-[#E2E8E4] flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono-num text-lg font-bold text-[#111C16]">
                      ₹{svc.price.toLocaleString('en-IN')}
                      <span className="text-xs font-normal text-[#4A5951]">
                        {' '}
                        / {getUnitLabel(svc.priceUnit)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleCompare(svc.id)}
                      className={`px-3 py-2.5 min-h-[42px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        isCompared
                          ? 'bg-emerald-50 border-emerald-700 text-emerald-900'
                          : 'bg-white border-[#E2E8E4] text-[#4A5951] hover:text-[#111C16]'
                      }`}
                    >
                      {isCompared ? t.marketplace.selected : t.marketplace.compare}
                    </button>
                    <button
                      type="button"
                      onClick={() => openServiceDetail(svc)}
                      className="px-4 py-2.5 min-h-[42px] text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {t.marketplace.bookNow}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Price Comparison Modal */}
      {showCompareModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2E8E4] rounded-xl max-w-4xl w-full max-h-[85vh] overflow-auto p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E8E4]">
              <div>
                <h3 className="text-lg font-bold text-[#111C16]">{t.marketplace.compare}</h3>
                <p className="text-xs text-[#4A5951] mt-0.5">
                  {selectedHub.name} ({selectedHub.district})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-2 text-[#4A5951] hover:text-[#111C16] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8E4] text-xs text-[#4A5951]">
                    <th className="py-3 pr-4 font-medium">{t.marketplace.tableService}</th>
                    {compareServices.map((svc) => (
                      <th key={svc.id} className="py-3 px-4 font-semibold text-[#111C16]">
                        {getSimpleCardTitle(svc)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E4]">
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951]">{t.marketplace.tableRate}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4 font-mono-num font-semibold">
                        ₹{svc.price.toLocaleString('en-IN')} / {getUnitLabel(svc.priceUnit)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951]">{t.bookingModal.provider}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4">
                        {svc.providerName}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951]">{t.marketplace.tableDistance}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4 font-mono-num">
                        {svc.distanceKm} km ({svc.district})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951]">{t.bookingModal.equipmentSpecs}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4 text-xs text-[#4A5951]">
                        {svc.equipmentDetails || 'Standard package'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4" />
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCompareModal(false);
                            openServiceDetail(svc);
                          }}
                          className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                        >
                          {t.marketplace.bookNow}
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Service Detail & Contiguous Booking Modal */}
      {activeService && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2E8E4] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-[#E2E8E4] px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div>
                <p className="text-xs text-emerald-800 font-medium">
                  {t.categories[activeService.categoryId] ?? activeService.categoryName} · {activeService.subcategory}
                </p>
                <h3 className="text-xl font-bold text-[#111C16]">
                  {getSimpleCardTitle(activeService)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveService(null)}
                className="p-2 text-[#4A5951] hover:text-[#111C16] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-6">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E8E4]">
                  <ServiceImage
                    imageKey={activeService.imageKey}
                    title={getSimpleCardTitle(activeService)}
                    categoryName={activeService.categoryName}
                    categoryId={activeService.categoryId}
                  />
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-[#111C16] mb-1.5">
                    {t.bookingModal.description}
                  </h4>
                  <p className="text-sm text-[#4A5951] leading-relaxed">{activeService.description}</p>
                </div>

                <div className="border-t border-[#E2E8E4] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-[#4A5951]">{t.bookingModal.provider}</div>
                    <div className="font-medium text-[#111C16] flex items-center gap-1.5 mt-0.5">
                      <span>{activeService.providerName}</span>
                      {activeService.providerVerified && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#4A5951]">{t.bookingModal.serviceArea}</div>
                    <div className="font-medium text-[#111C16] mt-0.5">
                      {activeService.location}, {activeService.district}
                    </div>
                  </div>
                  {activeService.equipmentDetails && (
                    <div>
                      <div className="text-xs text-[#4A5951]">{t.bookingModal.equipmentSpecs}</div>
                      <div className="font-medium text-[#111C16] mt-0.5">
                        {activeService.equipmentDetails}
                      </div>
                    </div>
                  )}
                  {activeService.licenceInfo && (
                    <div>
                      <div className="text-xs text-[#4A5951]">{t.bookingModal.licenceRef}</div>
                      <div className="font-mono-num text-xs text-[#111C16] mt-1">
                        {activeService.licenceInfo}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-[#E2E8E4] pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-[#111C16]">
                      {t.bookingModal.farmerReviews} ({activeServiceReviews.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setReportTarget(activeService);
                        setReportReason('');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-[#4A5951] hover:text-red-700 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{t.bookingModal.reportListing}</span>
                    </button>
                  </div>

                  {activeServiceReviews.length === 0 ? (
                    <p className="text-xs text-[#4A5951]">{t.bookingModal.noReviews}</p>
                  ) : (
                    <div className="space-y-3">
                      {activeServiceReviews.map((rev) => (
                        <div key={rev.id} className="border border-[#E2E8E4] rounded-lg p-3.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#111C16]">{rev.farmerName}</span>
                            <span className="font-mono-num text-amber-700 font-medium">
                              {rev.rating}/5 ★
                            </span>
                          </div>
                          <p className="text-xs text-[#4A5951] mt-1.5">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5">
                <form
                  onSubmit={handleConfirmBooking}
                  className="bg-[#F7F9F7] border border-[#E2E8E4] rounded-xl p-5 space-y-4 sticky top-20"
                >
                  <div className="flex items-baseline justify-between pb-3 border-b border-[#E2E8E4]">
                    <div>
                      <span className="font-mono-num text-2xl font-bold text-[#111C16]">
                        ₹{activeService.price.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-[#4A5951]">
                        {' '}
                        / {getUnitLabel(activeService.priceUnit)}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-emerald-800">
                      {activeService.isAvailable ? t.marketplace.available : t.marketplace.busy}
                    </span>
                  </div>

                  {bookingBanner && (
                    <div className="p-3 bg-emerald-50 border border-emerald-700/30 rounded-lg text-xs text-emerald-900 font-medium space-y-2">
                      <p>{bookingBanner}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveService(null);
                          onViewBookings();
                        }}
                        className="inline-block px-3 py-1.5 bg-emerald-700 text-white rounded-md font-semibold hover:bg-emerald-800 cursor-pointer"
                      >
                        {t.bookingModal.viewBookings}
                      </button>
                    </div>
                  )}

                  {bookingError && (
                    <div className="p-3 bg-red-50 border border-red-300 rounded-lg text-xs text-red-800">
                      {bookingError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] mb-1">
                      {t.bookingModal.requiredDate}
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-[#4A5951] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="date"
                        required
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#E2E8E4] rounded-lg text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] mb-1">
                      {t.bookingModal.preferredTime}
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="number"
                          min={1}
                          max={12}
                          required
                          aria-label={t.bookingModal.timeHour}
                          value={timeHour}
                          onChange={(e) => setTimeHour(e.target.value)}
                          onBlur={() => {
                            const h = Math.min(12, Math.max(1, parseInt(timeHour, 10) || 7));
                            setTimeHour(String(h).padStart(2, '0'));
                          }}
                          placeholder="07"
                          className="w-full px-3 py-2.5 bg-white border border-[#E2E8E4] rounded-lg text-sm text-center font-mono-num"
                        />
                        <span className="font-bold text-[#4A5951]">:</span>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          required
                          aria-label={t.bookingModal.timeMinute}
                          value={timeMinute}
                          onChange={(e) => setTimeMinute(e.target.value)}
                          onBlur={() => {
                            const m = Math.min(59, Math.max(0, parseInt(timeMinute, 10) || 0));
                            setTimeMinute(String(m).padStart(2, '0'));
                          }}
                          placeholder="00"
                          className="w-full px-3 py-2.5 bg-white border border-[#E2E8E4] rounded-lg text-sm text-center font-mono-num"
                        />
                      </div>

                      <div className="flex items-center p-1 bg-white border border-[#E2E8E4] rounded-lg shrink-0">
                        {(['AM', 'PM'] as const).map((period) => (
                          <button
                            key={period}
                            type="button"
                            onClick={() => setTimePeriod(period)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              timePeriod === period
                                ? 'bg-emerald-700 text-white'
                                : 'text-[#4A5951] hover:text-[#111C16]'
                            }`}
                          >
                            {period}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] mb-1">
                      {t.bookingModal.farmLocation}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={200}
                      value={serviceLocation}
                      onChange={(e) => setServiceLocation(e.target.value)}
                      placeholder="Village, taluk, or landmark"
                      className="w-full px-3 py-2.5 bg-white border border-[#E2E8E4] rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] mb-1">
                      {t.bookingModal.quantity} ({getUnitLabel(activeService.priceUnit)})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => setQuantityText(String(Math.max(1, parsedQuantity - 1)))}
                        className="w-11 h-11 bg-white border border-[#E2E8E4] rounded-lg text-base font-bold text-[#111C16] hover:bg-slate-50 cursor-pointer shrink-0"
                      >
                        -
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        required
                        value={quantityText}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^0-9]/g, '');
                          setQuantityText(digits);
                        }}
                        onBlur={() => {
                          const normalized = Math.min(500, Math.max(1, parseInt(quantityText, 10) || 1));
                          setQuantityText(String(normalized));
                        }}
                        placeholder="1"
                        className="w-full px-3 py-2.5 bg-white border border-[#E2E8E4] rounded-lg text-sm text-center font-mono-num"
                      />
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => setQuantityText(String(Math.min(500, parsedQuantity + 1)))}
                        className="w-11 h-11 bg-white border border-[#E2E8E4] rounded-lg text-base font-bold text-[#111C16] hover:bg-slate-50 cursor-pointer shrink-0"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] mb-1">
                      {t.bookingModal.instructions}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm resize-none"
                    />
                  </div>

                  <div className="pt-2 border-t border-[#E2E8E4] space-y-3">
                    <div>
                      <div className="text-xs font-medium text-[#111C16] mb-1.5">
                        {t.bookingModal.paymentMethod}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPayNowTestMode(false)}
                          className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            !payNowTestMode
                              ? 'border-emerald-700 bg-emerald-50 text-[#111C16] ring-1 ring-emerald-700'
                              : 'border-[#E2E8E4] bg-white text-[#4A5951]'
                          }`}
                        >
                          <div className="text-xs font-bold">{t.bookingModal.payOnSpotTitle}</div>
                          <div className="text-[11px] leading-snug mt-0.5 opacity-85">
                            {t.bookingModal.payOnSpotDesc}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayNowTestMode(true)}
                          className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            payNowTestMode
                              ? 'border-emerald-700 bg-emerald-50 text-[#111C16] ring-1 ring-emerald-700'
                              : 'border-[#E2E8E4] bg-white text-[#4A5951]'
                          }`}
                        >
                          <div className="text-xs font-bold">{t.bookingModal.payOnlineTitle}</div>
                          <div className="text-[11px] leading-snug mt-0.5 opacity-85">
                            {t.bookingModal.payOnlineDesc}
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-sm font-semibold text-[#111C16] pt-1">
                      <span>{t.bookingModal.estimatedTotal}</span>
                      <span className="font-mono-num text-lg">
                        ₹{(activeService.price * parsedQuantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={bookingSubmitting || !activeService.isAvailable}
                    className="w-full py-3 px-4 min-h-[46px] bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {!isSignedIn
                      ? t.bookingModal.signInToBook
                      : bookingSubmitting
                        ? t.bookingModal.submitting
                        : t.bookingModal.submitBooking}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report Issue Modal */}
      {reportTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleReportSubmit}
            className="bg-white border border-[#E2E8E4] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111C16]">{t.bookingModal.reportListing}</h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1 text-[#4A5951] hover:text-[#111C16]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4A5951]">
              {getSimpleCardTitle(reportTarget)} ({reportTarget.providerName})
            </p>
            <textarea
              required
              minLength={5}
              maxLength={400}
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-3.5 py-2 text-xs font-medium border border-[#E2E8E4] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportSubmitting}
                className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50"
              >
                {reportSubmitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
