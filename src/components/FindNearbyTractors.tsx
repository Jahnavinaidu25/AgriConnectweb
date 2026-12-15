import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Columns3,
  LocateFixed,
  MapPin,
  SlidersHorizontal,
  Star,
  Tractor,
} from 'lucide-react';
import { LocationHub, TRACTOR_CATEGORIES, haversineKm } from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import {
  PreferredLanguage,
  Review,
  SavedAddress,
  ServiceListing,
  formatSavedAddress,
  formatShortAddress,
} from '../types/marketplace';
import { ServiceImage } from './ServiceImage';
import { detectLiveFarmGps, reverseGeocodeCoords } from '../utils/geolocation';

interface FindNearbyTractorsProps {
  t: TranslationBundle;
  language: PreferredLanguage;
  services: ServiceListing[];
  reviews: Review[];
  selectedHub: LocationHub;
  activeAddress: SavedAddress | null;
  onOpenAddressBook: () => void;
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onOpenCompare: () => void;
  onSelectTractor: (svc: ServiceListing) => void;
}

export function FindNearbyTractors({
  t,
  language,
  services,
  reviews,
  selectedHub,
  activeAddress,
  onOpenAddressBook,
  compareIds,
  onToggleCompare,
  onOpenCompare,
  onSelectTractor,
}: FindNearbyTractorsProps) {
  const xt = EXTRA_TRANSLATIONS[language];

  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsPlaceLabel, setGpsPlaceLabel] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [tractorCategory, setTractorCategory] = useState<string>('all');
  const [minHp, setMinHp] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [availableOnly, setAvailableOnly] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<'distance' | 'price_asc' | 'rating'>('distance');

  const searchCenter: LocationHub = useMemo(() => {
    if (gpsCoords) {
      return {
        name: xt.gpsActiveLabel,
        district: gpsPlaceLabel || `${gpsCoords.lat.toFixed(3)}, ${gpsCoords.lng.toFixed(3)}`,
        lat: gpsCoords.lat,
        lng: gpsCoords.lng,
      };
    }
    if (activeAddress) {
      return {
        name: activeAddress.label,
        district: activeAddress.district,
        lat: activeAddress.lat,
        lng: activeAddress.lng,
      };
    }
    return selectedHub;
  }, [gpsCoords, activeAddress, selectedHub, xt.gpsActiveLabel]);

  const ratingsByService = useMemo(() => {
    const map: Record<string, { avg: number; count: number }> = {};
    reviews.forEach((rev) => {
      if (!map[rev.serviceId]) map[rev.serviceId] = { avg: 0, count: 0 };
      map[rev.serviceId].avg += rev.rating;
      map[rev.serviceId].count += 1;
    });
    Object.keys(map).forEach((id) => {
      map[id].avg = Math.round((map[id].avg / map[id].count) * 10) / 10;
    });
    return map;
  }, [reviews]);

  const tractorListings = useMemo(() => {
    const parsedMaxPrice = Number(maxPrice) > 0 ? Number(maxPrice) : Infinity;

    return services
      .filter((s) => (s.listingType === 'tractor' || s.categoryId === 'tractor') && s.isActive && !s.isDisabled)
      .map((svc) => {
        const distanceKm = haversineKm(searchCenter.lat, searchCenter.lng, svc.lat, svc.lng);
        const stats = ratingsByService[svc.id] ?? { avg: 0, count: 0 };
        const effectiveHp = svc.horsepower || 0;
        const unitRates = [
          svc.pricePerHour ? { unit: 'hour', price: svc.pricePerHour } : null,
          svc.pricePerAcre ? { unit: 'acre', price: svc.pricePerAcre } : null,
          svc.pricePerDay ? { unit: 'day', price: svc.pricePerDay } : null,
        ].filter((x): x is { unit: string; price: number } => Boolean(x));

        return {
          ...svc,
          distanceKm,
          ratingAvg: stats.avg,
          reviewCount: stats.count,
          effectiveHp,
          unitRates,
        };
      })
      .filter((svc) => {
        if (tractorCategory !== 'all' && (svc.tractorCategory || '') !== tractorCategory) return false;
        if (minHp > 0 && svc.effectiveHp < minHp) return false;
        if (svc.price > parsedMaxPrice) return false;
        if (availableOnly && !svc.isAvailable) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
        return a.distanceKm - b.distanceKm;
      });
  }, [services, searchCenter, ratingsByService, tractorCategory, minHp, maxPrice, availableOnly, sortBy]);

  const handleRequestGps = async () => {
    setGpsLoading(true);
    setGpsError(null);
    setGpsNotice(xt.gpsDetectingAddress);
    const result = await detectLiveFarmGps();
    if (!result.coords) {
      setGpsLoading(false);
      setGpsCoords(null);
      setGpsPlaceLabel(null);
      setGpsNotice(null);
      const errMap: Record<string, string> = {
        denied: xt.gpsErrorDenied,
        timeout: xt.gpsErrorTimeout,
        insecure_context: xt.gpsErrorInsecure,
        unsupported: xt.gpsErrorUnsupported,
        unavailable: xt.gpsErrorUnavailable,
      };
      setGpsError(errMap[result.errorReason || 'unavailable'] || xt.gpsErrorUnavailable);
      return;
    }

    setGpsCoords(result.coords);
    try {
      const geo = await reverseGeocodeCoords(result.coords.lat, result.coords.lng);
      const placeParts = [geo?.village, geo?.district, geo?.state].filter(Boolean);
      const label = placeParts.length > 0 ? placeParts.join(', ') : geo?.formattedAddress || '';
      if (label) {
        setGpsPlaceLabel(label);
        setGpsNotice(`${xt.gpsAttachedMsg}: ${label} (${result.coords.lat.toFixed(4)}, ${result.coords.lng.toFixed(4)})`);
      } else {
        setGpsPlaceLabel(null);
        setGpsNotice(`${xt.gpsAttachedMsg}: ${result.coords.lat.toFixed(4)}, ${result.coords.lng.toFixed(4)}`);
      }
    } catch {
      setGpsPlaceLabel(null);
      setGpsNotice(`${xt.gpsAttachedMsg}: ${result.coords.lat.toFixed(4)}, ${result.coords.lng.toFixed(4)}`);
    } finally {
      setGpsLoading(false);
    }
  };

  return (
    <section
      id="find-nearby-tractors"
      aria-label={xt.findTractorsTitle}
      className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 sm:p-6 space-y-5 transition-colors"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E2E8E4] dark:border-[#26362C]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/20 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Tractor className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#111C16] dark:text-[#EDF5EF]">{xt.findTractorsTitle}</h2>
            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">
              {gpsCoords && gpsPlaceLabel
                ? gpsPlaceLabel
                : activeAddress
                  ? formatShortAddress(activeAddress)
                  : `${searchCenter.name} (${searchCenter.district})`}{' '}
              ·{' '}
              <span className="font-mono-num font-semibold text-emerald-800 dark:text-emerald-300">
                {tractorListings.length}
              </span>{' '}
              {t.marketplace.listingsShown}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={gpsLoading}
            onClick={handleRequestGps}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer disabled:opacity-60 ${
              gpsCoords
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-[#F7F9F7] dark:bg-[#101914] text-[#111C16] dark:text-[#EDF5EF] border-[#E2E8E4] dark:border-[#26362C] hover:bg-emerald-50 dark:hover:bg-[#1E2E24]'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>
              {gpsLoading
                ? xt.gpsDetecting
                : gpsCoords
                  ? `${xt.gpsActiveLabel} (${gpsCoords.lat.toFixed(2)}, ${gpsCoords.lng.toFixed(2)})`
                  : xt.detectLocationBtn}
            </span>
          </button>

          {gpsCoords && (
            <button
              type="button"
              onClick={() => {
                setGpsCoords(null);
                setGpsPlaceLabel(null);
                setGpsNotice(null);
                setGpsError(null);
              }}
              className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#4A5951] dark:text-[#9BB0A3] rounded-lg hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
            >
              {xt.activeAddressLabel}
            </button>
          )}

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span>
                {t.marketplace.compare} ({compareIds.length}/3)
              </span>
            </button>
          )}
        </div>
      </div>

      {gpsError && (
        <div
          role="alert"
          className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg text-xs text-amber-900 dark:text-amber-200"
        >
          {gpsError}
        </div>
      )}

      {gpsNotice && !gpsError && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-700/40 rounded-lg text-xs text-emerald-900 dark:text-emerald-200">
          {gpsNotice}
        </div>
      )}

      {/* Active Farm Land Address Banner */}
      <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <div className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">
              {activeAddress
                ? `${xt.activeAddressLabel}: ${activeAddress.label}`
                : `${xt.activeAddressLabel}: ${selectedHub.name} (${selectedHub.district})`}
            </div>
            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">
              {activeAddress ? formatSavedAddress(activeAddress) : xt.noAddressesSaved}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddressBook}
          className="px-3.5 py-2 text-xs font-semibold bg-white dark:bg-[#131D17] border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-300 rounded-lg hover:bg-emerald-50 dark:hover:bg-[#1E2E24] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {xt.changeAddressBtn}
        </button>
      </div>

      {/* Category, HP, Price, Availability & Sort Controls */}
      <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-3.5 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A5951] dark:text-[#9BB0A3]">
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{t.marketplace.filters}</span>
        </span>

        <select
          aria-label={xt.categoryFilterLabel}
          value={tractorCategory}
          onChange={(e) => setTractorCategory(e.target.value)}
          className="px-3 py-1.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]"
        >
          <option value="all">{xt.categoryFilterLabel}: {xt.anyLabel}</option>
          {TRACTOR_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          aria-label={xt.minHpLabel}
          value={minHp}
          onChange={(e) => setMinHp(Number(e.target.value) || 0)}
          className="px-3 py-1.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]"
        >
          <option value={0}>{xt.minHpLabel}: {xt.anyLabel}</option>
          <option value={20}>20+ {xt.hpUnit}</option>
          <option value={35}>35+ {xt.hpUnit}</option>
          <option value={45}>45+ {xt.hpUnit}</option>
          <option value={50}>50+ {xt.hpUnit}</option>
          <option value={60}>60+ {xt.hpUnit}</option>
        </select>

        <input
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder={xt.maxPriceLabel}
          className="w-32 px-3 py-1.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs font-mono-num text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500"
        />

        <select
          aria-label="Sort nearby tractors"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-1.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]"
        >
          <option value="distance">{xt.nearestToFarmLabel}</option>
          <option value="price_asc">{t.marketplace.priceLowHigh}</option>
          <option value="rating">{t.marketplace.highestRated}</option>
        </select>

        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] cursor-pointer px-1">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.target.checked)}
            className="rounded border-slate-300 dark:border-[#26362C] text-emerald-700"
          />
          <span>{t.marketplace.availableToday}</span>
        </label>
      </div>

      {/* Results Cards Grid (No List/Map toggle) */}
      {tractorListings.length === 0 ? (
        <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF]">{xt.noTractorsFound}</p>
          <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{xt.noTractorsHint}</p>
          <button
            type="button"
            onClick={() => {
              setTractorCategory('all');
              setMinHp(0);
              setMaxPrice('');
              setAvailableOnly(false);
            }}
            className="mt-2 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
          >
            {t.marketplace.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {tractorListings.map((svc) => {
            const isCompared = compareIds.includes(svc.id);
            const unitLabel = t.priceUnits[svc.priceUnit] ?? svc.priceUnit;
            return (
              <article
                key={svc.id}
                className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className="cursor-pointer" onClick={() => onSelectTractor(svc)}>
                  <div className="aspect-[16/10] bg-slate-100 dark:bg-[#16221B] relative">
                    <ServiceImage
                      imageKey={svc.imageKey}
                      photoUrls={svc.photoUrls}
                      title={svc.title}
                      categoryName={svc.categoryName}
                      categoryId={svc.categoryId}
                    />
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-1 bg-white/95 dark:bg-[#131D17]/95 border border-[#E2E8E4] dark:border-[#26362C] rounded-md text-[11px] font-bold font-mono-num text-[#111C16] dark:text-[#EDF5EF] flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                      <span>{svc.distanceKm} km</span>
                    </div>
                    {svc.horsepower ? (
                      <div className="absolute top-2.5 right-2.5 px-2.5 py-1 bg-emerald-700 text-white rounded-md text-[11px] font-bold font-mono-num">
                        {svc.horsepower} {xt.hpUnit}
                      </div>
                    ) : null}
                  </div>

                  <div className="p-4 space-y-2 bg-white dark:bg-[#131D17]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                          {[svc.brand, svc.tractorCategory].filter(Boolean).join(' · ') || svc.subcategory}
                        </div>
                        <h3 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF] leading-snug mt-0.5">
                          {svc.title}
                        </h3>
                      </div>

                      {svc.reviewCount > 0 ? (
                        <div className="flex items-center gap-1 text-xs font-mono-num text-[#111C16] dark:text-[#EDF5EF] shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          <span>{svc.ratingAvg}</span>
                        </div>
                      ) : (
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            svc.isAvailable ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {svc.isAvailable ? t.marketplace.available : t.marketplace.busy}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3] flex items-center gap-1.5">
                      <span className="font-medium text-[#111C16] dark:text-[#EDF5EF]">{svc.providerName}</span>
                      {svc.providerVerified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />}
                      <span>· {svc.location}, {svc.district}</span>
                    </div>

                    {svc.equipmentDetails && (
                      <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] line-clamp-2">{svc.equipmentDetails}</p>
                    )}

                    {svc.unitRates.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-mono-num text-[#4A5951] dark:text-[#9BB0A3]">
                        {svc.unitRates.map((r) => (
                          <span key={r.unit} className="px-2 py-0.5 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded">
                            ₹{r.price.toLocaleString('en-IN')}/{t.priceUnits[r.unit as keyof typeof t.priceUnits] ?? r.unit}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 bg-white dark:bg-[#131D17] border-t border-[#E2E8E4] dark:border-[#26362C] flex items-center justify-between gap-2">
                  <div className="font-mono-num text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">
                    {svc.price > 0 ? (
                      <>
                        ₹{svc.price.toLocaleString('en-IN')}
                        <span className="text-xs font-normal text-[#4A5951] dark:text-[#9BB0A3]"> / {unitLabel}</span>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        {xt.priceOnRequestLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleCompare(svc.id)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                        isCompared
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-700 dark:border-emerald-500 text-emerald-900 dark:text-emerald-200'
                          : 'bg-white dark:bg-[#101914] border-[#E2E8E4] dark:border-[#26362C] text-[#4A5951] dark:text-[#9BB0A3]'
                      }`}
                    >
                      {isCompared ? t.marketplace.selected : t.marketplace.compare}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectTractor(svc)}
                      className="px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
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
    </section>
  );
}
