import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Columns3,
  Droplets,
  Flag,
  FlaskConical,
  Globe,
  Hammer,
  HeartHandshake,
  Layers,
  LocateFixed,
  MapPin,
  Package,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sprout,
  Star,
  Tractor,
  Truck,
  Users,
  Wheat,
  Wrench,
  X,
} from 'lucide-react';
import {
  LOCATION_HUBS,
  LocationHub,
  PROVIDER_SERVICE_CATEGORIES,
  haversineKm,
  isKarnatakaDistrict,
  normalizeKarnatakaDistrict,
  normalizeStateName,
} from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { LANGUAGE_LABELS, TRANSLATIONS, TranslationBundle } from '../data/i18n';
import {
  AppNotification,
  PreferredLanguage,
  PriceUnit,
  Review,
  SavedAddress,
  ServiceBookingDetails,
  ServiceBookingType,
  ServiceCategory,
  ServiceListing,
  UserPrivateInfo,
  UserProfile,
  formatBookingDetailsEntries,
  formatSavedAddress,
  formatShortAddress,
  getBookingTypeForService,
  getFarmerNameForProfile,
} from '../types/marketplace';
import { LocationSearchResult, detectLiveFarmGps, reverseGeocodeCoords } from '../utils/geolocation';
import { FindNearbyTractors } from './FindNearbyTractors';
import {
  LocationPermissionSection,
  ServiceFormState,
  ServiceSpecificBookingFields,
  buildServiceDetailsPayload,
  createInitialServiceFormState,
} from './ServiceBookingForms';
import { ServiceImage } from './ServiceImage';
import { VoiceMicButton } from './VoiceInputControl';
import { WeatherWidget } from './WeatherWidget';

function renderCategoryIcon(catId: string, selected: boolean) {
  const cls = `w-4 h-4 shrink-0 ${selected ? 'text-white' : 'text-emerald-700 dark:text-emerald-400'}`;
  switch (catId) {
    case 'tractor':
      return <Tractor className={cls} />;
    case 'harvester':
      return <Wheat className={cls} />;
    case 'jcb':
    case 'borewell':
      return <Hammer className={cls} />;
    case 'machinery':
    case 'equipment_rental':
      return <Wrench className={cls} />;
    case 'drone':
    case 'spraying':
      return <Radio className={cls} />;
    case 'soil_testing':
      return <FlaskConical className={cls} />;
    case 'manpower':
      return <Users className={cls} />;
    case 'seeds':
      return <Sprout className={cls} />;
    case 'land_services':
      return <Layers className={cls} />;
    case 'cold_storage':
      return <Snowflake className={cls} />;
    case 'crop_sales':
      return <Truck className={cls} />;
    case 'cattle_sales':
      return <HeartHandshake className={cls} />;
    case 'irrigation':
      return <Droplets className={cls} />;
    default:
      return <Package className={cls} />;
  }
}

interface MarketplaceViewProps {
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  savedAddresses: SavedAddress[];
  activeAddress: SavedAddress | null;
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
  onSelectAddress: (addr: SavedAddress) => Promise<void>;
  onOpenAddressBook: (initialView?: 'list' | 'add') => void;
  onOpenNotifications: () => void;
  onRequireSignIn: () => void;
  onSeedCatalog: () => Promise<void>;
  onCreateBooking: (params: {
    service: ServiceListing;
    scheduledDate: string;
    scheduledTime: string;
    serviceLocation: string;
    farmerLat?: number;
    farmerLng?: number;
    locationPermissionGranted?: boolean;
    serviceType?: ServiceBookingType;
    serviceDetails?: ServiceBookingDetails;
    quantity: number;
    selectedPriceUnit?: PriceUnit;
    selectedUnitPrice?: number;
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
  savedAddresses,
  activeAddress,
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
  onSelectAddress,
  onOpenAddressBook,
  onOpenNotifications,
  onRequireSignIn,
  onSeedCatalog,
  onCreateBooking,
  onSubmitReport,
  onViewBookings,
}: MarketplaceViewProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const farmerAddresses = useMemo(
    () => savedAddresses.filter((a) => a.roleType === 'farmer'),
    [savedAddresses],
  );

  const effectiveCenter: LocationHub = useMemo(() => {
    if (activeAddress) {
      return {
        name: activeAddress.label,
        district: activeAddress.district,
        lat: activeAddress.lat,
        lng: activeAddress.lng,
      };
    }
    return selectedHub;
  }, [activeAddress, selectedHub]);

  const resultsSectionRef = useRef<HTMLElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [availableOnly, setAvailableOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'distance' | 'price_asc' | 'price_desc' | 'rating'>('distance');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  const [activeService, setActiveService] = useState<ServiceListing | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [scheduledDate, setScheduledDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [timeHour, setTimeHour] = useState('07');
  const [timeMinute, setTimeMinute] = useState('00');
  const [timePeriod, setTimePeriod] = useState<'AM' | 'PM'>('AM');
  const [selectedBookingAddressId, setSelectedBookingAddressId] = useState<string>(
    activeAddress?.id ?? '',
  );
  const [bookingState, setBookingState] = useState<string>('Karnataka');
  const [bookingDistrict, setBookingDistrict] = useState<string>(
    activeAddress?.district || profile?.farmerDistrict || profile?.district || selectedHub.district,
  );
  const [serviceLocation, setServiceLocation] = useState(
    activeAddress
      ? formatSavedAddress(activeAddress)
      : profile?.farmerLocation
        ? `${profile.farmerLocation}, ${profile.farmerDistrict || profile.district}`
        : selectedHub.name,
  );
  const [farmerLat, setFarmerLat] = useState<number | undefined>(activeAddress?.lat);
  const [farmerLng, setFarmerLng] = useState<number | undefined>(activeAddress?.lng);
  const [capturingGps, setCapturingGps] = useState(false);
  const [gpsLocationMsg, setGpsLocationMsg] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsConfirmed, setGpsConfirmed] = useState(false);
  const [resolvingBookingAddress, setResolvingBookingAddress] = useState(false);

  const [selectedRateUnit, setSelectedRateUnit] = useState<PriceUnit>('hour');
  const [quantityText, setQuantityText] = useState('1');
  const [serviceFormState, setServiceFormState] = useState<ServiceFormState | null>(null);
  const [notes, setNotes] = useState('');
  const [payNowTestMode, setPayNowTestMode] = useState(false);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingBanner, setBookingBanner] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const parsedQuantity = useMemo(() => {
    const n = parseFloat(quantityText);
    if (!Number.isFinite(n)) return 1;
    return Math.min(500, Math.max(0.5, Math.round(n * 10) / 10));
  }, [quantityText]);

  const [reportTarget, setReportTarget] = useState<ServiceListing | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    if (!activeAddress || !activeService) return;
    setSelectedBookingAddressId(activeAddress.id);
    const normDist = normalizeKarnatakaDistrict(activeAddress.district) || activeAddress.district;
    setBookingState(isKarnatakaDistrict(normDist) ? 'Karnataka' : 'Other');
    setBookingDistrict(normDist);
    setServiceLocation(formatSavedAddress(activeAddress));
    setFarmerLat(activeAddress.lat);
    setFarmerLng(activeAddress.lng);
    setGpsConfirmed(true);
    setGpsError(null);
  }, [activeAddress, activeService]);

  const getSimpleCardTitle = (svc: ServiceListing) => {
    if (svc.id.startsWith('svc_') && t.shortServiceNames[svc.categoryId]) {
      return svc.title.length > 26 ? t.shortServiceNames[svc.categoryId] : svc.title;
    }
    return svc.title;
  };

  const getCategoryLabel = (cat: ServiceCategory) => t.categories[cat.id] ?? cat.name;
  const getUnitLabel = (unit: ServiceListing['priceUnit']) => t.priceUnits[unit] ?? unit;

  const rateOptionsForActive = useMemo(() => {
    if (!activeService) return [] as { unit: PriceUnit; price: number }[];
    const opts: { unit: PriceUnit; price: number }[] = [];
    if (activeService.pricePerHour && activeService.pricePerHour > 0) {
      opts.push({ unit: 'hour', price: activeService.pricePerHour });
    }
    if (activeService.pricePerAcre && activeService.pricePerAcre > 0) {
      opts.push({ unit: 'acre', price: activeService.pricePerAcre });
    }
    if (activeService.pricePerDay && activeService.pricePerDay > 0) {
      opts.push({ unit: 'day', price: activeService.pricePerDay });
    }
    if (!opts.some((o) => o.unit === activeService.priceUnit)) {
      opts.unshift({ unit: activeService.priceUnit, price: activeService.price });
    }
    return opts;
  }, [activeService]);

  const activeUnitPrice = useMemo(() => {
    const matched = rateOptionsForActive.find((o) => o.unit === selectedRateUnit);
    return matched?.price ?? activeService?.price ?? 0;
  }, [rateOptionsForActive, selectedRateUnit, activeService]);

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

  const visibleServices = useMemo(
    () => services.filter((s) => s.isActive && !s.isDisabled),
    [services],
  );

  const displayCategories = useMemo(() => {
    const existingIds = new Set(categories.map((c) => c.id));
    const extras: ServiceCategory[] = [];
    visibleServices.forEach((svc) => {
      if (!existingIds.has(svc.categoryId)) {
        existingIds.add(svc.categoryId);
        const opt = PROVIDER_SERVICE_CATEGORIES.find((o) => o.id === svc.categoryId);
        extras.push({
          id: svc.categoryId,
          name: opt?.name || svc.categoryName || svc.categoryId,
          slug: svc.categoryId,
          description: opt?.description || svc.categoryName,
          iconKey: svc.categoryId,
          isActive: true,
          sortOrder: categories.length + extras.length + 1,
        });
      }
    });
    return [...categories, ...extras];
  }, [categories, visibleServices]);

  const enrichedServices = useMemo(() => {
    return visibleServices.map((svc) => {
      const distanceKm = haversineKm(effectiveCenter.lat, effectiveCenter.lng, svc.lat, svc.lng);
      const stats = ratingsByService[svc.id] ?? { avg: 0, count: 0, items: [] };
      return {
        ...svc,
        distanceKm,
        ratingAvg: stats.avg,
        reviewCount: stats.count,
        serviceReviews: stats.items,
      };
    });
  }, [visibleServices, effectiveCenter, ratingsByService]);

  const matchesSearchTokens = (svc: ServiceListing, tokens: string[]): boolean => {
    if (tokens.length === 0) return true;
    const shortTitle = getSimpleCardTitle(svc);
    const localizedCatTokens = Object.values(TRANSLATIONS).flatMap((bundle) => [
      bundle.categories[svc.categoryId] ?? '',
      bundle.shortServiceNames[svc.categoryId] ?? '',
      bundle.priceUnits[svc.priceUnit] ?? '',
      ...(bundle.providerForm.localizedSubcategories[svc.categoryId] ?? []),
    ]);
    const hay = [
      svc.title,
      shortTitle,
      svc.brand ?? '',
      svc.tractorCategory ?? '',
      svc.horsepower ? `${svc.horsepower} ${svc.horsepower}hp ${svc.horsepower} hp` : '',
      svc.categoryId.replace(/_/g, ' '),
      svc.categoryName,
      svc.subcategory,
      svc.providerName,
      svc.location,
      svc.district,
      svc.description,
      svc.equipmentDetails,
      svc.additionalCharges ?? '',
      svc.licenceInfo ?? '',
      svc.priceUnit,
      ...localizedCatTokens,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => hay.includes(token));
  };

  const searchTokens = useMemo(
    () =>
      searchQuery
        .trim()
        .toLowerCase()
        .split(/[\s,]+/)
        .filter(Boolean),
    [searchQuery],
  );

  const searchMatchedServices = useMemo(() => {
    return enrichedServices
      .filter((svc) => {
        if (districtFilter !== 'all' && svc.district !== districtFilter) return false;
        if (availableOnly && !svc.isAvailable) return false;
        return matchesSearchTokens(svc, searchTokens);
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
        return a.distanceKm - b.distanceKm;
      });
  }, [enrichedServices, districtFilter, availableOnly, searchTokens, sortBy]);

  const filteredServices = useMemo(() => {
    if (selectedCategoryId === 'all') return searchMatchedServices;
    return searchMatchedServices.filter((svc) => svc.categoryId === selectedCategoryId);
  }, [searchMatchedServices, selectedCategoryId]);

  const handleSearchTextChange = (nextValue: string) => {
    setSearchQuery(nextValue);
    const nextTokens = nextValue
      .trim()
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(Boolean);
    if (nextTokens.length > 0 && selectedCategoryId !== 'all') {
      const hasInSelectedCategory = enrichedServices.some(
        (svc) =>
          svc.categoryId === selectedCategoryId &&
          (districtFilter === 'all' || svc.district === districtFilter) &&
          (!availableOnly || svc.isAvailable) &&
          matchesSearchTokens(svc, nextTokens),
      );
      if (!hasInSelectedCategory) {
        setSelectedCategoryId('all');
      }
    }
  };

  const scrollToSearchResults = () => {
    window.requestAnimationFrame(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      searchTokens.length > 0 &&
      selectedCategoryId !== 'all' &&
      filteredServices.length === 0 &&
      searchMatchedServices.length > 0
    ) {
      setSelectedCategoryId('all');
    }
    scrollToSearchResults();
  };

  const searchButtonLabel =
    language === 'Kannada'
      ? 'ಹುಡುಕಿ'
      : language === 'Hindi'
        ? 'खोजें'
        : language === 'Telugu'
          ? 'వెతకండి'
          : 'Search';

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
    setActivePhotoIdx(0);
    setSelectedRateUnit(svc.priceUnit);
    setBookingError(null);
    setBookingBanner(null);
    setGpsLocationMsg(null);
    setGpsError(null);
    setResolvingBookingAddress(false);
    setQuantityText('1');
    setPayNowTestMode(false);
    const chosenAddr = activeAddress ?? farmerAddresses[0] ?? null;
    setServiceFormState(createInitialServiceFormState(svc, Boolean(chosenAddr)));
    if (chosenAddr) {
      const normDist = normalizeKarnatakaDistrict(chosenAddr.district) || chosenAddr.district;
      setSelectedBookingAddressId(chosenAddr.id);
      setBookingState(isKarnatakaDistrict(normDist) ? 'Karnataka' : 'Other');
      setBookingDistrict(normDist);
      setServiceLocation(formatSavedAddress(chosenAddr));
      setFarmerLat(chosenAddr.lat);
      setFarmerLng(chosenAddr.lng);
      setGpsConfirmed(true);
    } else {
      const rawDist = profile?.farmerDistrict || profile?.district || selectedHub.district;
      const normDist = normalizeKarnatakaDistrict(rawDist) || rawDist;
      setSelectedBookingAddressId('');
      setBookingState(isKarnatakaDistrict(normDist) || !rawDist ? 'Karnataka' : 'Other');
      setBookingDistrict(normDist || selectedHub.district);
      setServiceLocation(
        privateInfo?.address ||
          (profile
            ? `${profile.farmerLocation || profile.location}, ${normDist}`
            : selectedHub.name),
      );
      setFarmerLat(undefined);
      setFarmerLng(undefined);
      setGpsConfirmed(false);
    }
  };

  const handleSelectBookingAddressCard = (addr: SavedAddress) => {
    const normDist = normalizeKarnatakaDistrict(addr.district) || addr.district;
    setSelectedBookingAddressId(addr.id);
    setBookingState(isKarnatakaDistrict(normDist) ? 'Karnataka' : 'Other');
    setBookingDistrict(normDist);
    setServiceLocation(formatSavedAddress(addr));
    setFarmerLat(addr.lat);
    setFarmerLng(addr.lng);
    setGpsConfirmed(true);
    setGpsError(null);
    setServiceFormState((prev) => (prev ? { ...prev, locationPermissionGranted: true } : prev));
    setGpsLocationMsg(null);
    void onSelectAddress(addr).catch((err) => {
      setBookingError(err instanceof Error ? err.message : 'Unable to switch active farm address.');
    });
  };

  const applyReverseGeocodedBookingLocation = async (lat: number, lng: number) => {
    setResolvingBookingAddress(true);
    try {
      const geo = await reverseGeocodeCoords(lat, lng);

      if (!geo) {
        setGpsError((prev) => prev || xt.reverseGeocodeError);
        return;
      }

      const mappedState = geo.state ? normalizeStateName(geo.state) : '';
      const mappedDistrict = geo.district ? normalizeKarnatakaDistrict(geo.district) : '';
      if (mappedState) {
        setBookingState(mappedState);
      } else if (mappedDistrict && isKarnatakaDistrict(mappedDistrict)) {
        setBookingState('Karnataka');
      }
      if (mappedDistrict) {
        setBookingDistrict(mappedDistrict);
      }

      const parts = [geo.village, mappedDistrict || geo.district, mappedState || geo.state].filter(Boolean);
      const nextSummary = parts.length > 0 ? parts.join(', ') : geo.formattedAddress;
      if (nextSummary) {
        setServiceLocation(nextSummary.slice(0, 200));
      }
    } catch {
      setGpsError((prev) => prev || xt.reverseGeocodeError);
    } finally {
      setResolvingBookingAddress(false);
    }
  };

  const handleCaptureBookingGps = async () => {
    setCapturingGps(true);
    setGpsError(null);
    setGpsLocationMsg(xt.gpsDetectingAddress);
    const result = await detectLiveFarmGps();
    setCapturingGps(false);
    if (!result.coords) {
      setGpsLocationMsg(null);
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

    setFarmerLat(result.coords.lat);
    setFarmerLng(result.coords.lng);
    setGpsConfirmed(false);
    setServiceFormState((prev) =>
      prev ? { ...prev, locationPermissionGranted: true } : prev,
    );
    setGpsLocationMsg(
      `${xt.fieldCoordsSaved}: ${result.coords.lat.toFixed(5)}, ${result.coords.lng.toFixed(5)}`,
    );
    await applyReverseGeocodedBookingLocation(result.coords.lat, result.coords.lng);
  };

  const handleBookingMapCoordsChange = (coords: { lat: number; lng: number }) => {
    setFarmerLat(coords.lat);
    setFarmerLng(coords.lng);
    setGpsConfirmed(false);
    setGpsError(null);
    setGpsLocationMsg(`${xt.fieldCoordsSaved}: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
    void applyReverseGeocodedBookingLocation(coords.lat, coords.lng);
  };

  const handleSelectBookingMapPlace = (place: LocationSearchResult) => {
    setSelectedBookingAddressId('');
    setFarmerLat(place.lat);
    setFarmerLng(place.lng);
    setGpsConfirmed(false);
    setGpsError(null);
    setServiceFormState((prev) =>
      prev ? { ...prev, locationPermissionGranted: true } : prev,
    );
    const mappedState = place.state ? normalizeStateName(place.state) : '';
    const mappedDistrict = place.district ? normalizeKarnatakaDistrict(place.district) : '';
    if (mappedState) {
      setBookingState(mappedState);
    } else if (mappedDistrict && isKarnatakaDistrict(mappedDistrict)) {
      setBookingState('Karnataka');
    }
    if (mappedDistrict) {
      setBookingDistrict(mappedDistrict);
    }
    const parts = [place.village, mappedDistrict || place.district, mappedState || place.state].filter(Boolean);
    const nextSummary = parts.length > 0 ? parts.join(', ') : place.formattedAddress;
    if (nextSummary) {
      setServiceLocation(nextSummary.slice(0, 200));
    }
    setGpsLocationMsg(`${xt.fieldCoordsSaved}: ${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}`);
  };

  const handleConfirmBookingMapLocation = () => {
    if (typeof farmerLat !== 'number' || typeof farmerLng !== 'number') return;
    setGpsConfirmed(true);
    setGpsError(null);
    setServiceFormState((prev) =>
      prev ? { ...prev, locationPermissionGranted: true } : prev,
    );
    setGpsLocationMsg(
      `${xt.locationConfirmedBadge}: ${farmerLat.toFixed(5)}, ${farmerLng.toFixed(5)}`,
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
    if (serviceLocation.trim().length < 2) {
      setBookingError('Please enter or select your farm location (minimum 2 characters).');
      return;
    }

    const activeBookingType = getBookingTypeForService(activeService);
    const currentFormState =
      serviceFormState ?? createInitialServiceFormState(activeService, Boolean(activeAddress));
    const { serviceDetails, validationError } = buildServiceDetailsPayload(
      activeBookingType,
      currentFormState,
      parsedQuantity,
      selectedRateUnit,
    );
    if (validationError) {
      setBookingError(validationError);
      return;
    }

    const parsedHour = Math.min(12, Math.max(1, parseInt(timeHour, 10) || 7));
    const parsedMin = Math.min(59, Math.max(0, parseInt(timeMinute, 10) || 0));
    const formattedTime = `${String(parsedHour).padStart(2, '0')}:${String(parsedMin).padStart(2, '0')} ${timePeriod}`;

    const permissionGranted =
      currentFormState.locationPermissionGranted &&
      typeof farmerLat === 'number' &&
      typeof farmerLng === 'number';

    const distClean = bookingDistrict.trim();
    const finalLocation =
      distClean && !serviceLocation.toLowerCase().includes(distClean.toLowerCase())
        ? `${serviceLocation.trim()}, ${distClean}`.slice(0, 200)
        : serviceLocation.trim().slice(0, 200);

    setBookingSubmitting(true);
    setBookingError(null);
    try {
      await onCreateBooking({
        service: activeService,
        scheduledDate,
        scheduledTime: formattedTime,
        serviceLocation: finalLocation,
        farmerLat: permissionGranted ? farmerLat : undefined,
        farmerLng: permissionGranted ? farmerLng : undefined,
        locationPermissionGranted: permissionGranted,
        serviceType: activeBookingType,
        serviceDetails,
        quantity: parsedQuantity,
        selectedPriceUnit: selectedRateUnit,
        selectedUnitPrice: activeUnitPrice,
        notes,
        payNowTestMode: activeUnitPrice > 0 ? payNowTestMode : false,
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
    if (reportReason.trim().length < 5) {
      setReportError('Please enter at least 5 characters describing the issue.');
      return;
    }
    setReportSubmitting(true);
    setReportError(null);
    try {
      await onSubmitReport({
        targetType: 'service',
        targetId: reportTarget.id,
        reason: reportReason.trim(),
      });
      setReportTarget(null);
      setReportReason('');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleAdminSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCatalog();
    } catch (err) {
      console.error('Seed catalog failed:', err);
    } finally {
      setSeeding(false);
    }
  };

  const activeServiceReviews = activeService ? ratingsByService[activeService.id]?.items ?? [] : [];
  const activePhotos = activeService?.photoUrls?.filter(Boolean) ?? [];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Workspace Toolbar: Namaste + Farmer Name + Farm Address Picker + Language + Updates */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#E2E8E4] dark:border-[#26362C]">
        <div>
          <p className="text-xs font-medium text-[#4A5951] dark:text-[#9BB0A3]">
            {profile
              ? `${t.marketplace.welcomeBack}, ${getFarmerNameForProfile(profile)}`
              : t.marketplace.marketplaceSubtitle}
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{effectiveCenter.district}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#111C16] dark:text-[#EDF5EF] tracking-tight mt-1 text-balance">
            {t.marketplace.heroHeadline}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Clickable Farm Land Address Bar */}
          <button
            type="button"
            onClick={() => onOpenAddressBook('list')}
            className="flex items-center gap-2.5 bg-white dark:bg-[#131D17] border border-emerald-700/30 dark:border-emerald-500/40 rounded-lg px-3.5 py-2 text-left min-h-[44px] max-w-[300px] hover:bg-emerald-50/40 dark:hover:bg-[#1E2E24] transition-colors cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                <span className="truncate">
                  {activeAddress ? activeAddress.label : xt.activeAddressLabel}
                </span>
                <ChevronDown className="w-3 h-3 shrink-0" />
              </div>
              <div className="text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] truncate">
                {activeAddress
                  ? formatShortAddress(activeAddress)
                  : `${selectedHub.name} (${selectedHub.district})`}
              </div>
            </div>
          </button>

          <label className="flex items-center gap-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg px-3 py-2.5 text-sm min-h-[44px]">
            <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <select
              aria-label="Select dashboard language"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as PreferredLanguage)}
              className="bg-transparent text-[#111C16] dark:text-[#EDF5EF] font-medium focus:outline-none cursor-pointer"
            >
              {(Object.keys(LANGUAGE_LABELS) as PreferredLanguage[]).map((langKey) => (
                <option key={langKey} value={langKey}>
                  {LANGUAGE_LABELS[langKey]}
                </option>
              ))}
            </select>
          </label>

          {isSignedIn && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm font-medium text-[#111C16] dark:text-[#EDF5EF] hover:bg-slate-50 dark:hover:bg-[#1E2E24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>{t.marketplace.updates}</span>
              {unreadCount > 0 && (
                <span className="font-mono-num text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  ({unreadCount})
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Hero Split Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white/92 dark:bg-[#131D17]/95 backdrop-blur-[2px] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-6 sm:p-8 flex flex-col justify-between transition-colors">
          <div>
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 tracking-wide mb-2">
              {t.marketplace.heroKicker}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#111C16] dark:text-[#EDF5EF] leading-tight text-balance max-w-xl">
              {t.marketplace.heroBadge}
            </h2>
            <p className="text-sm sm:text-base text-[#4A5951] dark:text-[#9BB0A3] mt-3 max-w-xl leading-relaxed">
              {t.marketplace.heroBody}
            </p>
          </div>

          <div className="mt-6 pt-6 border-t border-[#E2E8E4] dark:border-[#26362C]">
            <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#4A5951] dark:text-[#9BB0A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchTextChange(e.target.value)}
                  placeholder={t.marketplace.searchPlaceholder}
                  aria-label={t.marketplace.searchPlaceholder}
                  className={`w-full pl-10 py-3 min-h-[46px] bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951]/70 dark:placeholder:text-[#9BB0A3]/70 focus:outline-none focus:ring-2 focus:ring-emerald-700 ${
                    searchQuery ? 'pr-10' : 'pr-4'
                  }`}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchTextChange('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] hover:bg-slate-200/70 dark:hover:bg-[#1E2E24] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="submit"
                  className="px-4 py-3 min-h-[46px] bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span>{searchButtonLabel}</span>
                </button>
                <VoiceMicButton
                  language={language}
                  currentValue={searchQuery}
                  onTextChange={handleSearchTextChange}
                  maxLength={100}
                />
              </div>
            </form>

            {searchTokens.length > 0 && (
              <div
                aria-live="polite"
                className="mt-3 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                    <span className="font-mono-num text-emerald-800 dark:text-emerald-300">{filteredServices.length}</span>{' '}
                    {t.marketplace.listingsShown}
                  </span>
                  <div className="flex items-center gap-2">
                    {filteredServices.length > 0 && (
                      <button
                        type="button"
                        onClick={scrollToSearchResults}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-white dark:bg-[#131D17] border border-emerald-700/30 dark:border-emerald-500/40 rounded-md hover:bg-emerald-50 dark:hover:bg-[#1E2E24] cursor-pointer"
                      >
                        <span>{t.marketplace.listingsShown}</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSearchTextChange('')}
                      className="px-2 py-1 text-xs font-medium text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
                    >
                      {t.bookingsView.cancelLabel}
                    </button>
                  </div>
                </div>

                {filteredServices.length === 0 ? (
                  <div className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                    <span>{t.marketplace.noMatches}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId('all');
                        setDistrictFilter('all');
                        setAvailableOnly(false);
                        setSearchQuery('');
                      }}
                      className="px-3 py-1.5 bg-emerald-700 text-white rounded-md font-semibold hover:bg-emerald-800 cursor-pointer"
                    >
                      {t.marketplace.resetFilters}
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8E4] dark:divide-[#26362C] bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg overflow-hidden">
                    {filteredServices.slice(0, 5).map((svc) => (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => openServiceDetail(svc)}
                        className="w-full px-3 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-emerald-50/50 dark:hover:bg-[#1E2E24] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] truncate">
                            {getSimpleCardTitle(svc)}
                          </div>
                          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3] truncate">
                            {t.categories[svc.categoryId] ?? svc.categoryName} · {svc.location}, {svc.district}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-mono-num font-bold text-emerald-800 dark:text-emerald-300">
                            {svc.price > 0
                              ? `₹${svc.price.toLocaleString('en-IN')} / ${getUnitLabel(svc.priceUnit)}`
                              : xt.priceOnRequestLabel}
                          </div>
                          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {t.marketplace.bookNow}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-3 gap-4 mt-5 text-sm">
              <div>
                <div className="font-mono-num text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">
                  {categories.length}
                </div>
                <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.marketplace.statCategories}</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">12 hr</div>
                <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.marketplace.statResponse}</div>
              </div>
              <div>
                <div className="font-mono-num text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">
                  {visibleServices.length}
                </div>
                <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.marketplace.listingsShown}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E2E8E4] dark:border-[#26362C] min-h-[260px] bg-slate-100 dark:bg-[#131D17] relative">
          <img
            src="/src/assets/images/hero_agriconnect_tractor_1797010358042.jpg"
            alt="Modern agricultural tractor preparing farmland at dawn"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
            <p className="text-xs font-medium text-white/90">
              {effectiveCenter.district} · {t.marketplace.liveAvailability}
            </p>
            <p className="text-sm font-semibold mt-0.5">{t.marketplace.readyForScheduling}</p>
          </div>
        </div>
      </section>

      {/* Real-time Weather Widget */}
      <WeatherWidget hub={effectiveCenter} t={t} />

      {/* Dedicated Find Nearby Tractors Section (No radius filter, no list/map toggle) */}
      <FindNearbyTractors
        t={t}
        language={language}
        services={visibleServices}
        reviews={reviews}
        selectedHub={effectiveCenter}
        activeAddress={activeAddress}
        onOpenAddressBook={() => onOpenAddressBook('list')}
        compareIds={compareIds}
        onToggleCompare={toggleCompare}
        onOpenCompare={() => setShowCompareModal(true)}
        onSelectTractor={openServiceDetail}
      />

      {/* Simple 3-Step Farmer Guide */}
      <section aria-label={xt.easyStepsTitle} className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
        <h2 className="text-sm font-bold text-[#111C16] dark:text-[#EDF5EF] mb-3">{xt.easyStepsTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg p-3.5">
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">{xt.easyStep1Title}</div>
            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-1">{xt.easyStep1Desc}</p>
          </div>
          <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg p-3.5">
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">{xt.easyStep2Title}</div>
            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-1">{xt.easyStep2Desc}</p>
          </div>
          <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg p-3.5">
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">{xt.easyStep3Title}</div>
            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-1">{xt.easyStep3Desc}</p>
          </div>
        </div>
      </section>

      {/* All Farm Services Section */}
      <section
        id="marketplace-results"
        ref={resultsSectionRef}
        aria-label={xt.allServicesTab}
        className="space-y-4 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[#111C16] dark:text-[#EDF5EF]">{t.marketplace.browseByCategory}</h2>
          <div className="flex items-center gap-2">
            {searchTokens.length > 0 && (
              <button
                type="button"
                onClick={() => handleSearchTextChange('')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 rounded-md hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
              >
                <span>“{searchQuery.trim()}”</span>
                <X className="w-3 h-3" />
              </button>
            )}
            <span className="text-xs text-[#4A5951] dark:text-[#9BB0A3] tabular-nums">
              {filteredServices.length} {t.marketplace.listingsShown}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('all')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[46px] text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategoryId === 'all'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white dark:bg-[#131D17] text-[#111C16] dark:text-[#EDF5EF] border-[#E2E8E4] dark:border-[#26362C] hover:border-emerald-700/40 dark:hover:border-emerald-500/50'
            }`}
          >
            {renderCategoryIcon('all', selectedCategoryId === 'all')}
            <span>{t.marketplace.allCategories}</span>
          </button>
          {displayCategories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[46px] text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white dark:bg-[#131D17] text-[#111C16] dark:text-[#EDF5EF] border-[#E2E8E4] dark:border-[#26362C] hover:border-emerald-700/40 dark:hover:border-emerald-500/50'
                }`}
              >
                {renderCategoryIcon(cat.id, active)}
                <span>{getCategoryLabel(cat)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter, Sort & Price Comparison Bar (No List/Map toggle) */}
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#4A5951] dark:text-[#9BB0A3]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t.marketplace.filters}</span>
          </div>

          <select
            aria-label="Filter by district"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]"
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
            className="px-3 py-2 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]"
          >
            <option value="distance">{xt.nearestToFarmLabel}</option>
            <option value="price_asc">{t.marketplace.priceLowHigh}</option>
            <option value="price_desc">{t.marketplace.priceHighLow}</option>
            <option value="rating">{t.marketplace.highestRated}</option>
          </select>

          <label className="flex items-center gap-2 text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="rounded border-slate-300 dark:border-[#26362C] text-emerald-700 focus:ring-emerald-700"
            />
            <span>{t.marketplace.availableToday}</span>
          </label>
        </div>

        <div className="flex items-center gap-3">
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="flex items-center gap-2 px-3.5 py-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 rounded-lg text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {t.marketplace.compare} ({compareIds.length}/3)
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Live Service Cards Grid */}
      {filteredServices.length === 0 ? (
        <div className="bg-white/92 dark:bg-[#131D17]/95 backdrop-blur-[2px] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-12 text-center">
          {visibleServices.length === 0 ? (
            <>
              <p className="text-base font-semibold text-[#111C16] dark:text-[#EDF5EF]">No services listed yet</p>
              <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] mt-1">
                Service providers can add machinery and agricultural services manually from the Service Provider Hub.
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-semibold text-[#111C16] dark:text-[#EDF5EF]">{t.marketplace.noMatches}</p>
              <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] mt-1">{t.marketplace.noMatchesHint}</p>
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
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredServices.map((svc) => {
            const isCompared = compareIds.includes(svc.id);
            const simpleTitle = getSimpleCardTitle(svc);

            return (
              <article
                key={svc.id}
                className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => openServiceDetail(svc)}
                  className="text-left cursor-pointer focus:outline-none"
                >
                  <div className="aspect-[4/3] bg-slate-100 dark:bg-[#16221B] overflow-hidden">
                    <ServiceImage
                      imageKey={svc.imageKey}
                      photoUrls={svc.photoUrls}
                      title={simpleTitle}
                      categoryName={svc.categoryName}
                      categoryId={svc.categoryId}
                    />
                  </div>

                  <div className="p-5 pb-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xl font-bold text-[#111C16] dark:text-[#EDF5EF] leading-tight">
                        {simpleTitle}
                      </h3>

                      {svc.reviewCount > 0 ? (
                        <div className="flex items-center gap-1 text-xs font-mono-num text-[#111C16] dark:text-[#EDF5EF] shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          <span>{svc.ratingAvg}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#4A5951] dark:text-[#9BB0A3] shrink-0">
                          {svc.isAvailable ? t.marketplace.available : t.marketplace.busy}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 text-sm text-[#4A5951] dark:text-[#9BB0A3]">
                      <span>{svc.location}, {svc.district}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{svc.distanceKm} km {xt.fromYourAddress}</span>
                      {svc.horsepower ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num font-semibold text-emerald-800 dark:text-emerald-300">
                            {svc.horsepower} HP
                          </span>
                        </>
                      ) : null}
                      {svc.providerVerified && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{t.marketplace.verified}</span>
                          </span>
                        </>
                      )}
                    </div>

                    <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3] truncate">{svc.providerName}</div>
                  </div>
                </button>

                <div className="px-5 py-4 border-t border-[#E2E8E4] dark:border-[#26362C] flex items-center justify-between gap-3">
                  <div>
                    <div className="font-mono-num text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">
                      {svc.price > 0 ? (
                        <>
                          ₹{svc.price.toLocaleString('en-IN')}
                          <span className="text-xs font-normal text-[#4A5951] dark:text-[#9BB0A3]">
                            {' '}
                            / {getUnitLabel(svc.priceUnit)}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                          {xt.priceOnRequestLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleCompare(svc.id)}
                      className={`px-3 py-2.5 min-h-[42px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        isCompared
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-700 dark:border-emerald-500 text-emerald-900 dark:text-emerald-200'
                          : 'bg-white dark:bg-[#101914] border-[#E2E8E4] dark:border-[#26362C] text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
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
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-4xl w-full max-h-[85vh] overflow-auto p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E8E4] dark:border-[#26362C]">
              <div>
                <h3 className="text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">{t.marketplace.compare}</h3>
                <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">
                  {effectiveCenter.name} ({effectiveCenter.district})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-2 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8E4] dark:border-[#26362C] text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                    <th className="py-3 pr-4 font-medium">{t.marketplace.tableService}</th>
                    {compareServices.map((svc) => (
                      <th key={svc.id} className="py-3 px-4 font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                        {getSimpleCardTitle(svc)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E4] dark:divide-[#26362C] text-[#111C16] dark:text-[#EDF5EF]">
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.marketplace.tableRate}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4 font-mono-num font-semibold">
                        {svc.price > 0
                          ? `₹${svc.price.toLocaleString('en-IN')} / ${getUnitLabel(svc.priceUnit)}`
                          : xt.priceOnRequestLabel}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.bookingModal.provider}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4">
                        {svc.providerName}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.marketplace.tableDistance}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4 font-mono-num">
                        {svc.distanceKm} km ({svc.district})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.bookingModal.equipmentSpecs}</td>
                    {compareServices.map((svc) => (
                      <td key={svc.id} className="py-3 px-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                        {[svc.brand, svc.horsepower ? `${svc.horsepower} HP` : '', svc.equipmentDetails]
                          .filter(Boolean)
                          .join(' · ') || 'Standard package'}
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

      {/* Service Detail & Farm Address Booking Modal */}
      {activeService && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white dark:bg-[#131D17] border-b border-[#E2E8E4] dark:border-[#26362C] px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div>
                <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                  {t.categories[activeService.categoryId] ?? activeService.categoryName} · {activeService.subcategory}
                </p>
                <h3 className="text-xl font-bold text-[#111C16] dark:text-[#EDF5EF]">
                  {getSimpleCardTitle(activeService)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveService(null)}
                className="p-2 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-6">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E8E4] dark:border-[#26362C] bg-slate-100 dark:bg-[#16221B]">
                  {activePhotos.length > 0 ? (
                    <img
                      src={activePhotos[activePhotoIdx] || activePhotos[0]}
                      alt={activeService.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ServiceImage
                      imageKey={activeService.imageKey}
                      title={getSimpleCardTitle(activeService)}
                      categoryName={activeService.categoryName}
                      categoryId={activeService.categoryId}
                    />
                  )}
                </div>

                {activePhotos.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {activePhotos.map((url, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActivePhotoIdx(idx)}
                        className={`w-16 h-12 rounded-lg overflow-hidden border shrink-0 cursor-pointer ${
                          activePhotoIdx === idx ? 'border-emerald-700 ring-2 ring-emerald-700' : 'border-[#E2E8E4] dark:border-[#26362C]'
                        }`}
                      >
                        <img src={url} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mb-1.5">
                    {t.bookingModal.description}
                  </h4>
                  <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] leading-relaxed">{activeService.description}</p>
                </div>

                <div className="border-t border-[#E2E8E4] dark:border-[#26362C] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.bookingModal.provider}</div>
                    <div className="font-medium text-[#111C16] dark:text-[#EDF5EF] flex items-center gap-1.5 mt-0.5">
                      <span>{activeService.providerName}</span>
                      {activeService.providerVerified && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.bookingModal.serviceArea}</div>
                    <div className="font-medium text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                      {activeService.location}, {activeService.district}
                    </div>
                  </div>
                  {(activeService.brand || activeService.horsepower || activeService.equipmentDetails) && (
                    <div>
                      <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.bookingModal.equipmentSpecs}</div>
                      <div className="font-medium text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                        {[
                          activeService.brand,
                          activeService.horsepower ? `${activeService.horsepower} HP` : '',
                          activeService.tractorCategory,
                          activeService.equipmentDetails,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                  )}
                  {activeService.additionalCharges && (
                    <div>
                      <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{xt.additionalChargesLabel}</div>
                      <div className="font-medium text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                        {activeService.additionalCharges}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-[#E2E8E4] dark:border-[#26362C] pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                      {t.bookingModal.farmerReviews} ({activeServiceReviews.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setReportTarget(activeService);
                        setReportReason('');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-[#4A5951] dark:text-[#9BB0A3] hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{t.bookingModal.reportListing}</span>
                    </button>
                  </div>

                  {activeServiceReviews.length === 0 ? (
                    <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.bookingModal.noReviews}</p>
                  ) : (
                    <div className="space-y-3">
                      {activeServiceReviews.map((rev) => (
                        <div key={rev.id} className="border border-[#E2E8E4] dark:border-[#26362C] rounded-lg p-3.5 bg-[#F7F9F7]/40 dark:bg-[#101914]">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#111C16] dark:text-[#EDF5EF]">{rev.farmerName}</span>
                            <span className="font-mono-num text-amber-700 dark:text-amber-400 font-medium">
                              {rev.rating}/5 ★
                            </span>
                          </div>
                          <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-1.5">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5">
                <form
                  onSubmit={handleConfirmBooking}
                  className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 space-y-4 sticky top-20"
                >
                  <div className="flex items-baseline justify-between pb-3 border-b border-[#E2E8E4] dark:border-[#26362C]">
                    <div>
                      {activeUnitPrice > 0 ? (
                        <>
                          <span className="font-mono-num text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF]">
                            ₹{activeUnitPrice.toLocaleString('en-IN')}
                          </span>
                          <span className="text-xs text-[#4A5951] dark:text-[#9BB0A3]"> / {getUnitLabel(selectedRateUnit)}</span>
                        </>
                      ) : (
                        <span className="text-base font-bold text-emerald-800 dark:text-emerald-300">
                          {xt.priceOnRequestLabel}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                      {activeService.isAvailable ? t.marketplace.available : t.marketplace.busy}
                    </span>
                  </div>

                  {rateOptionsForActive.length > 1 && (
                    <div>
                      <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1.5">
                        {xt.selectRateUnitLabel}
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {rateOptionsForActive.map((opt) => (
                          <button
                            key={opt.unit}
                            type="button"
                            onClick={() => {
                              setSelectedRateUnit(opt.unit);
                              if (
                                opt.unit === 'acre' &&
                                serviceFormState?.landArea &&
                                parseFloat(serviceFormState.landArea) >= 0.5
                              ) {
                                setQuantityText(serviceFormState.landArea);
                              }
                            }}
                            className={`px-2 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                              selectedRateUnit === opt.unit
                                ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:border-emerald-500 text-emerald-950 dark:text-emerald-200'
                                : 'border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#131D17] text-[#4A5951] dark:text-[#9BB0A3]'
                            }`}
                          >
                            <div>₹{opt.price.toLocaleString('en-IN')}</div>
                            <div className="text-[10px] font-normal">/ {getUnitLabel(opt.unit)}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {bookingBanner && (
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-700/30 dark:border-emerald-500/40 rounded-lg text-xs text-emerald-900 dark:text-emerald-200 font-medium space-y-2">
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
                    <div role="alert" className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200">
                      {bookingError}
                    </div>
                  )}

                  {/* Service-Specific Form Fields */}
                  {(() => {
                    const activeBookingType = getBookingTypeForService(activeService);
                    const currentState =
                      serviceFormState ??
                      createInitialServiceFormState(activeService, Boolean(activeAddress));
                    return (
                      <ServiceSpecificBookingFields
                        bookingType={activeBookingType}
                        service={activeService}
                        state={currentState}
                        language={language}
                        selectedRateUnit={selectedRateUnit}
                        onChangeState={(patch) =>
                          setServiceFormState((prev) => ({
                            ...(prev ?? currentState),
                            ...patch,
                          }))
                        }
                        onSyncLandAreaToQuantity={(acres) => setQuantityText(acres)}
                      />
                    );
                  })()}

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                      {getBookingTypeForService(activeService) === 'machinery'
                        ? 'Rental Date'
                        : t.bookingModal.requiredDate}
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-[#4A5951] dark:text-[#9BB0A3] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="date"
                        required
                        value={scheduledDate}
                        onChange={(e) => setScheduledDate(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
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
                          className="w-full px-3 py-2.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-center font-mono-num text-[#111C16] dark:text-[#EDF5EF]"
                        />
                        <span className="font-bold text-[#4A5951] dark:text-[#9BB0A3]">:</span>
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
                          className="w-full px-3 py-2.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-center font-mono-num text-[#111C16] dark:text-[#EDF5EF]"
                        />
                      </div>

                      <div className="flex items-center p-1 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg shrink-0">
                        {(['AM', 'PM'] as const).map((period) => (
                          <button
                            key={period}
                            type="button"
                            onClick={() => setTimePeriod(period)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              timePeriod === period
                                ? 'bg-emerald-700 text-white'
                                : 'text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
                            }`}
                          >
                            {period}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Farm Address + Karnataka 31 Districts + Interactive GPS Map Picker */}
                  <LocationPermissionSection
                    t={t}
                    language={language}
                    farmerAddresses={farmerAddresses}
                    selectedBookingAddressId={selectedBookingAddressId}
                    serviceState={bookingState}
                    serviceDistrict={bookingDistrict}
                    serviceLocation={serviceLocation}
                    farmerLat={farmerLat}
                    farmerLng={farmerLng}
                    locationPermissionGranted={
                      (serviceFormState ??
                        createInitialServiceFormState(activeService, Boolean(activeAddress)))
                        .locationPermissionGranted
                    }
                    capturingGps={capturingGps}
                    gpsLocationMsg={gpsLocationMsg}
                    gpsError={gpsError}
                    gpsConfirmed={gpsConfirmed}
                    resolvingAddress={resolvingBookingAddress}
                    onOpenAddressBook={() => onOpenAddressBook('add')}
                    onSelectAddressCard={handleSelectBookingAddressCard}
                    onChangeServiceState={setBookingState}
                    onChangeServiceDistrict={setBookingDistrict}
                    onChangeServiceLocation={setServiceLocation}
                    onToggleLocationPermission={(granted) =>
                      setServiceFormState((prev) =>
                        prev ? { ...prev, locationPermissionGranted: granted } : prev,
                      )
                    }
                    onCaptureGps={handleCaptureBookingGps}
                    onMapCoordsChange={handleBookingMapCoordsChange}
                    onSelectMapPlace={handleSelectBookingMapPlace}
                    onConfirmMapLocation={handleConfirmBookingMapLocation}
                  />

                  {/* Quantity / Duration Stepper (hide redundant acres box when harvester/spraying is already billing per acre) */}
                  {!(
                    (getBookingTypeForService(activeService) === 'harvester' ||
                      getBookingTypeForService(activeService) === 'spraying') &&
                    selectedRateUnit === 'acre'
                  ) && (
                    <div>
                      <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                        {xt.durationAreaLabel} ({getUnitLabel(selectedRateUnit)})
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => {
                            const step = selectedRateUnit === 'acre' ? 0.5 : 1;
                            const next = Math.max(step, Math.round((parsedQuantity - step) * 10) / 10);
                            setQuantityText(String(next));
                          }}
                          className="w-11 h-11 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-base font-bold text-[#111C16] dark:text-[#EDF5EF] hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer shrink-0"
                        >
                          -
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          required
                          value={quantityText}
                          onChange={(e) => setQuantityText(e.target.value.replace(/[^0-9.]/g, ''))}
                          onBlur={() => {
                            const minQty = selectedRateUnit === 'acre' ? 0.5 : 1;
                            const normalized = Math.min(
                              500,
                              Math.max(minQty, Math.round((parseFloat(quantityText) || 1) * 10) / 10),
                            );
                            setQuantityText(String(normalized));
                          }}
                          className="w-full px-3 py-2.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-center font-mono-num text-[#111C16] dark:text-[#EDF5EF]"
                        />
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => {
                            const step = selectedRateUnit === 'acre' ? 0.5 : 1;
                            const next = Math.min(500, Math.round((parsedQuantity + step) * 10) / 10);
                            setQuantityText(String(next));
                          }}
                          className="w-11 h-11 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-base font-bold text-[#111C16] dark:text-[#EDF5EF] hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer shrink-0"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
                        {t.bookingModal.instructions}
                      </label>
                      <VoiceMicButton
                        compact
                        language={language}
                        currentValue={notes}
                        onTextChange={setNotes}
                        maxLength={500}
                      />
                    </div>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={xt.voiceHintOptional}
                      className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none"
                    />
                  </div>

                  <div className="pt-2 border-t border-[#E2E8E4] dark:border-[#26362C] space-y-3">
                    <div>
                      <div className="text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1.5">
                        {t.bookingModal.paymentMethod}
                      </div>
                      <div className={`grid ${activeUnitPrice > 0 ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                        <button
                          type="button"
                          onClick={() => setPayNowTestMode(false)}
                          className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            !payNowTestMode || activeUnitPrice <= 0
                              ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-[#111C16] dark:text-[#EDF5EF] ring-1 ring-emerald-700 dark:ring-emerald-500'
                              : 'border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#131D17] text-[#4A5951] dark:text-[#9BB0A3]'
                          }`}
                        >
                          <div className="text-xs font-bold">{t.bookingModal.payOnSpotTitle}</div>
                          <div className="text-[11px] leading-snug mt-0.5 opacity-85">
                            {t.bookingModal.payOnSpotDesc}
                          </div>
                        </button>
                        {activeUnitPrice > 0 && (
                          <button
                            type="button"
                            onClick={() => setPayNowTestMode(true)}
                            className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                              payNowTestMode
                                ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-[#111C16] dark:text-[#EDF5EF] ring-1 ring-emerald-700 dark:ring-emerald-500'
                                : 'border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#131D17] text-[#4A5951] dark:text-[#9BB0A3]'
                            }`}
                          >
                            <div className="text-xs font-bold">{t.bookingModal.payOnlineTitle}</div>
                            <div className="text-[11px] leading-snug mt-0.5 opacity-85">
                              {t.bookingModal.payOnlineDesc}
                            </div>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Booking Summary Card */}
                    {(() => {
                      const activeType = getBookingTypeForService(activeService);
                      const curState =
                        serviceFormState ??
                        createInitialServiceFormState(activeService, Boolean(activeAddress));
                      const preview = buildServiceDetailsPayload(
                        activeType,
                        curState,
                        parsedQuantity,
                        selectedRateUnit,
                      );
                      const detailEntries = formatBookingDetailsEntries({
                        serviceDetails: preview.serviceDetails,
                      });
                      return (
                        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg p-3 space-y-1.5 text-xs">
                          <div className="font-bold text-[#111C16] dark:text-[#EDF5EF]">{xt.bookingSummaryTitle}</div>
                          <div className="flex justify-between text-[#4A5951] dark:text-[#9BB0A3]">
                            <span>{getSimpleCardTitle(activeService)}</span>
                            <span className="font-mono-num">
                              {activeUnitPrice > 0
                                ? `${parsedQuantity} × ₹${activeUnitPrice.toLocaleString('en-IN')} / ${getUnitLabel(selectedRateUnit)}`
                                : `${parsedQuantity} ${getUnitLabel(selectedRateUnit)} · ${xt.priceOnRequestLabel}`}
                            </span>
                          </div>
                          {detailEntries.map((entry) => (
                            <div key={entry.label} className="flex justify-between gap-2 text-[#4A5951] dark:text-[#9BB0A3]">
                              <span>{entry.label}</span>
                              <span className="font-medium text-[#111C16] dark:text-[#EDF5EF] text-right truncate max-w-[190px]">
                                {entry.value}
                              </span>
                            </div>
                          ))}
                          <div className="flex justify-between text-[#4A5951] dark:text-[#9BB0A3]">
                            <span>{xt.districtLabel}</span>
                            <span className="font-medium text-[#111C16] dark:text-[#EDF5EF] text-right truncate max-w-[180px]">
                              {bookingDistrict || selectedHub.district}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#4A5951] dark:text-[#9BB0A3]">
                            <span>{t.bookingModal.farmLocation}</span>
                            <span className="truncate max-w-[180px] text-right font-medium text-[#111C16] dark:text-[#EDF5EF]">
                              {serviceLocation}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#4A5951] dark:text-[#9BB0A3]">
                            <span>GPS Sharing</span>
                            <span className="font-medium text-emerald-800 dark:text-emerald-300">
                              {curState.locationPermissionGranted && typeof farmerLat === 'number'
                                ? 'Permitted (Exact Pin)'
                                : 'Address Only (Private)'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-sm font-bold text-[#111C16] dark:text-[#EDF5EF] pt-1.5 border-t border-[#E2E8E4] dark:border-[#26362C]">
                            <span>{t.bookingModal.estimatedTotal}</span>
                            <span className="font-mono-num text-base text-emerald-800 dark:text-emerald-300">
                              {activeUnitPrice > 0
                                ? `₹${Math.round(activeUnitPrice * parsedQuantity).toLocaleString('en-IN')}`
                                : xt.priceOnRequestLabel}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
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
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleReportSubmit}
            className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">{t.bookingModal.reportListing}</h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="p-1 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">
              {getSimpleCardTitle(reportTarget)} ({reportTarget.providerName})
            </p>
            {reportError && (
              <div role="alert" className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200">
                {reportError}
              </div>
            )}
            <div className="flex justify-end">
              <VoiceMicButton
                compact
                language={language}
                currentValue={reportReason}
                onTextChange={setReportReason}
                maxLength={400}
              />
            </div>
            <textarea
              required
              minLength={5}
              maxLength={400}
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReportTarget(null);
                  setReportError(null);
                }}
                className="px-3.5 py-2 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reportSubmitting}
                className="px-4 py-2 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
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
