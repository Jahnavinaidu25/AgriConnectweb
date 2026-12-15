import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BellOff,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Globe,
  ImagePlus,
  LocateFixed,
  Lock,
  MapPin,
  Navigation,
  PauseCircle,
  Phone,
  PlayCircle,
  Plus,
  ShieldCheck,
  Tractor,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  GENERATED_IMAGE_MAP,
  INDIA_STATES,
  KARNATAKA_DISTRICTS,
  LOCATION_HUBS,
  PROVIDER_SERVICE_CATEGORIES,
  TRACTOR_CATEGORIES,
  isKarnatakaDistrict,
  normalizeKarnatakaDistrict,
  normalizeStateName,
} from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { LANGUAGE_LABELS, TranslationBundle } from '../data/i18n';
import {
  compressImageToDataUrl,
  getHubCoordsForLocation,
  subscribeToBookingTracking,
  upsertProviderTracking,
} from '../services/firestoreService';
import {
  BLUEPRINT_LIMITS,
  Booking,
  BookingStatus,
  ListingType,
  LiveTracking,
  PreferredLanguage,
  PriceUnit,
  SavedAddress,
  ServiceListing,
  UserProfile,
  formatBookingDetailsEntries,
  formatSavedAddress,
  formatShortAddress,
  getProviderNameForProfile,
} from '../types/marketplace';
import { FarmLocationPickerMap, FarmLocationPreviewMap } from './LiveTrackingMap';
import { ServiceImage } from './ServiceImage';
import { VoiceMicButton } from './VoiceInputControl';
import { LocationSearchResult, detectLiveFarmGps, reverseGeocodeCoords } from '../utils/geolocation';
import { resolveListingPrice } from '../utils/marketplaceRules';

interface ProviderHubViewProps {
  t: TranslationBundle;
  language: PreferredLanguage;
  onChangeLanguage: (lang: PreferredLanguage) => void;
  profile: UserProfile | null;
  savedAddresses: SavedAddress[];
  activeAddress: SavedAddress | null;
  myServices: ServiceListing[];
  incomingBookings: Booking[];
  onOpenAddressBook: (initialView?: 'list' | 'add') => void;
  onOpenProfileModal: () => void;
  onSaveService: (params: {
    existing?: ServiceListing | null;
    listingType: ListingType;
    categoryId: string;
    categoryName: string;
    subcategory: string;
    title: string;
    brand?: string;
    horsepower?: number;
    tractorCategory?: string;
    description: string;
    price: number;
    priceUnit: PriceUnit;
    pricePerHour?: number;
    pricePerAcre?: number;
    pricePerDay?: number;
    additionalCharges?: string;
    location: string;
    district: string;
    lat: number;
    lng: number;
    coverageRadiusKm: number;
    equipmentDetails: string;
    licenceInfo: string;
    imageKey: string;
    photoUrls: string[];
    isAvailable: boolean;
    isDisabled: boolean;
  }) => Promise<void>;
  onToggleAvailability: (svc: ServiceListing) => Promise<void>;
  onToggleDisabled: (svc: ServiceListing) => Promise<void>;
  onDeleteService: (svc: ServiceListing) => Promise<void>;
  onUpdateBookingStatus: (
    booking: Booking,
    nextStatus: BookingStatus,
    rejectionReason?: string,
  ) => Promise<void>;
  onLoadDemoData?: () => Promise<void>;
}

type ProviderTab = 'requests' | 'equipment' | 'services';
type BookingStatusFilter = 'pending' | 'accepted' | 'active' | 'completed' | 'rejected' | 'cancelled';

const PRICE_UNITS: PriceUnit[] = ['hour', 'acre', 'day', 'trip', 'fixed', 'quintal', 'kg', 'sample'];

export function ProviderHubView({
  t,
  language,
  onChangeLanguage,
  profile,
  savedAddresses,
  activeAddress,
  myServices,
  incomingBookings,
  onOpenAddressBook,
  onOpenProfileModal,
  onSaveService,
  onToggleAvailability,
  onToggleDisabled,
  onDeleteService,
  onUpdateBookingStatus,
  onLoadDemoData,
}: ProviderHubViewProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const providerAddresses = useMemo(
    () => savedAddresses.filter((a) => a.roleType === 'provider'),
    [savedAddresses],
  );
  const providerDisplay = getProviderNameForProfile(profile, t.providerView.hubLabel);
  const providerHeading =
    (profile?.businessName && profile.businessName.trim()) ||
    (profile?.providerDisplayName && profile.providerDisplayName.trim()) ||
    providerDisplay;

  const [activeTab, setActiveTab] = useState<ProviderTab>('requests');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<BookingStatusFilter>('pending');
  const [expandedFarmMapIds, setExpandedFarmMapIds] = useState<Record<string, boolean>>({});

  // Reject reason modal state
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Equipment / Service Form Modal state
  const [formMode, setFormMode] = useState<ListingType | null>(null);
  const [editing, setEditing] = useState<ServiceListing | null>(null);

  const [serviceCatId, setServiceCatId] = useState(PROVIDER_SERVICE_CATEGORIES[0].id);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [horsepowerInput, setHorsepowerInput] = useState<string>('45');
  const [tractorCategory, setTractorCategory] = useState<string>('45 HP Tractor');
  const [description, setDescription] = useState('');
  const [equipmentDetails, setEquipmentDetails] = useState('');
  const [additionalCharges, setAdditionalCharges] = useState('');

  const [priceUnit, setPriceUnit] = useState<PriceUnit>('hour');
  const [primaryPriceInput, setPrimaryPriceInput] = useState<string>('');
  const [pricePerHour, setPricePerHour] = useState<string>('');
  const [pricePerAcre, setPricePerAcre] = useState<string>('');
  const [pricePerDay, setPricePerDay] = useState<string>('');

  const [listingState, setListingState] = useState<string>('Karnataka');
  const [listingDistrict, setListingDistrict] = useState<string>(LOCATION_HUBS[0].district);
  const [listingVillage, setListingVillage] = useState<string>('');
  const [selectedListingAddressId, setSelectedListingAddressId] = useState<string>('');
  const [customLat, setCustomLat] = useState<number | null>(null);
  const [customLng, setCustomLng] = useState<number | null>(null);
  const [listingGpsLoading, setListingGpsLoading] = useState(false);
  const [listingGpsMsg, setListingGpsMsg] = useState<string | null>(null);
  const [listingGpsError, setListingGpsError] = useState<string | null>(null);
  const [listingGpsConfirmed, setListingGpsConfirmed] = useState(false);
  const [resolvingListingAddr, setResolvingListingAddr] = useState(false);
  const [showListingMapPicker, setShowListingMapPicker] = useState(false);

  const [imageKey, setImageKey] = useState('tractor_hero');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const [isAvailable, setIsAvailable] = useState(true);
  const [isDisabled, setIsDisabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [busyServiceId, setBusyServiceId] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [busyTrackingId, setBusyTrackingId] = useState<string | null>(null);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [bookingActionBanner, setBookingActionBanner] = useState<string | null>(null);
  const [bookingActionError, setBookingActionError] = useState<string | null>(null);
  const [trackingByBooking, setTrackingByBooking] = useState<Record<string, LiveTracking | null>>({});

  const handleTriggerDemoData = async () => {
    if (!onLoadDemoData || loadingDemo) return;
    setLoadingDemo(true);
    setBookingActionError(null);
    try {
      await onLoadDemoData();
      setBookingActionBanner(xt.demoLoadedBanner);
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to load demo data.');
    } finally {
      setLoadingDemo(false);
    }
  };

  const myEquipment = useMemo(
    () => myServices.filter((s) => s.listingType === 'tractor' || s.categoryId === 'tractor'),
    [myServices],
  );

  const myAgriServices = useMemo(
    () => myServices.filter((s) => s.listingType !== 'tractor' && s.categoryId !== 'tractor'),
    [myServices],
  );

  const bookingCounts = useMemo(() => {
    const counts: Record<BookingStatusFilter, number> = {
      pending: 0,
      accepted: 0,
      active: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
    };
    incomingBookings.forEach((b) => {
      if (b.status in counts) {
        counts[b.status as BookingStatusFilter] += 1;
      }
    });
    return counts;
  }, [incomingBookings]);

  const filteredBookings = useMemo(
    () => incomingBookings.filter((b) => b.status === bookingStatusFilter),
    [incomingBookings, bookingStatusFilter],
  );

  const activeBookings = useMemo(
    () => incomingBookings.filter((b) => b.status === 'accepted' || b.status === 'active'),
    [incomingBookings],
  );

  const totalEarnings = useMemo(
    () =>
      incomingBookings
        .filter((b) => b.status === 'completed')
        .reduce((sum, b) => sum + b.totalAmount, 0),
    [incomingBookings],
  );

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

  const activeServiceCategoryObj = useMemo(
    () =>
      PROVIDER_SERVICE_CATEGORIES.find((c) => c.id === serviceCatId) ??
      PROVIDER_SERVICE_CATEGORIES[0],
    [serviceCatId],
  );

  const openAddTractorForm = () => {
    setEditing(null);
    setFormMode('tractor');
    setTitle('');
    setBrand('');
    setTractorCategory('45 HP Tractor');
    setHorsepowerInput('45');
    setSubcategory('Rotavating & Ploughing');
    setDescription('');
    setEquipmentDetails('');
    setAdditionalCharges('');
    setPriceUnit('hour');
    setPrimaryPriceInput('');
    setPricePerHour('');
    setPricePerAcre('');
    setPricePerDay('');
    const defaultAddr = activeAddress ?? providerAddresses[0] ?? null;
    setSelectedListingAddressId(defaultAddr?.id ?? '');
    const initDist =
      defaultAddr?.district || profile?.providerDistrict || profile?.district || LOCATION_HUBS[0].district;
    const normDist = isKarnatakaDistrict(initDist) ? initDist : normalizeKarnatakaDistrict(initDist);
    setListingState(!initDist || isKarnatakaDistrict(normDist) ? 'Karnataka' : 'Other');
    setListingDistrict(isKarnatakaDistrict(normDist) ? normDist : initDist || LOCATION_HUBS[0].district);
    setListingVillage(
      defaultAddr
        ? formatShortAddress(defaultAddr)
        : profile?.providerLocation || profile?.location || '',
    );
    setCustomLat(defaultAddr ? defaultAddr.lat : null);
    setCustomLng(defaultAddr ? defaultAddr.lng : null);
    setListingGpsMsg(null);
    setListingGpsError(null);
    setListingGpsConfirmed(false);
    setShowListingMapPicker(false);
    setImageKey('tractor_hero');
    setPhotoUrls([]);
    setIsAvailable(true);
    setIsDisabled(false);
    setFormError(null);
  };

  const openAddServiceForm = () => {
    const firstCat = PROVIDER_SERVICE_CATEGORIES[0];
    setEditing(null);
    setFormMode('service');
    setServiceCatId(firstCat.id);
    setCustomCategoryName('');
    setSubcategory(firstCat.subcategories[0]);
    setTitle('');
    setBrand('');
    setHorsepowerInput('');
    setTractorCategory('');
    setDescription('');
    setEquipmentDetails('');
    setAdditionalCharges('');
    setPriceUnit(firstCat.defaultUnit);
    setPrimaryPriceInput('900');
    setPricePerHour('');
    setPricePerAcre(firstCat.defaultUnit === 'acre' ? '900' : '');
    setPricePerDay('');
    const defaultAddr = activeAddress ?? providerAddresses[0] ?? null;
    setSelectedListingAddressId(defaultAddr?.id ?? '');
    const initDist =
      defaultAddr?.district || profile?.providerDistrict || profile?.district || LOCATION_HUBS[0].district;
    const normDist = isKarnatakaDistrict(initDist) ? initDist : normalizeKarnatakaDistrict(initDist);
    setListingState(!initDist || isKarnatakaDistrict(normDist) ? 'Karnataka' : 'Other');
    setListingDistrict(isKarnatakaDistrict(normDist) ? normDist : initDist || LOCATION_HUBS[0].district);
    setListingVillage(
      defaultAddr
        ? formatShortAddress(defaultAddr)
        : profile?.providerLocation || profile?.location || '',
    );
    setCustomLat(defaultAddr ? defaultAddr.lat : null);
    setCustomLng(defaultAddr ? defaultAddr.lng : null);
    setListingGpsMsg(null);
    setListingGpsError(null);
    setListingGpsConfirmed(false);
    setShowListingMapPicker(false);
    setImageKey(firstCat.imageKey);
    setPhotoUrls([]);
    setIsAvailable(true);
    setIsDisabled(false);
    setFormError(null);
  };

  const openEditListing = (svc: ServiceListing) => {
    const isTractor = svc.listingType === 'tractor' || svc.categoryId === 'tractor';
    setEditing(svc);
    setFormMode(isTractor ? 'tractor' : 'service');
    if (!isTractor) {
      const matchedOpt = PROVIDER_SERVICE_CATEGORIES.find((c) => c.id === svc.categoryId);
      setServiceCatId(matchedOpt ? matchedOpt.id : 'other_service');
      setCustomCategoryName(matchedOpt ? '' : svc.categoryName);
    }
    setSubcategory(svc.subcategory);
    setTitle(svc.title);
    setBrand(svc.brand ?? '');
    setTractorCategory(svc.tractorCategory || '45 HP Tractor');
    setHorsepowerInput(svc.horsepower ? String(svc.horsepower) : '');
    setDescription(svc.description);
    setEquipmentDetails(svc.equipmentDetails);
    setAdditionalCharges(svc.additionalCharges ?? '');
    setPriceUnit(svc.priceUnit);
    setPrimaryPriceInput(svc.price > 0 ? String(svc.price) : '');
    setPricePerHour(svc.pricePerHour ? String(svc.pricePerHour) : '');
    setPricePerAcre(svc.pricePerAcre ? String(svc.pricePerAcre) : '');
    setPricePerDay(svc.pricePerDay ? String(svc.pricePerDay) : '');
    setSelectedListingAddressId('');
    const normDist = isKarnatakaDistrict(svc.district)
      ? svc.district
      : normalizeKarnatakaDistrict(svc.district);
    setListingState(!svc.district || isKarnatakaDistrict(normDist) ? 'Karnataka' : 'Other');
    setListingDistrict(isKarnatakaDistrict(normDist) ? normDist : svc.district || LOCATION_HUBS[0].district);
    setListingVillage(svc.location || '');
    setCustomLat(svc.lat);
    setCustomLng(svc.lng);
    setListingGpsMsg(null);
    setListingGpsError(null);
    setListingGpsConfirmed(false);
    setShowListingMapPicker(false);
    setImageKey(svc.imageKey);
    setPhotoUrls(svc.photoUrls ?? []);
    setIsAvailable(svc.isAvailable);
    setIsDisabled(Boolean(svc.isDisabled));
    setFormError(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadingPhotos(true);
    setFormError(null);
    try {
      const remaining = BLUEPRINT_LIMITS.PHOTO_ARRAY_MAX - photoUrls.length;
      const toProcess = files.slice(0, Math.max(0, remaining));
      const encoded = await Promise.all(toProcess.map((f) => compressImageToDataUrl(f)));
      setPhotoUrls((prev) => [...prev, ...encoded].slice(0, BLUEPRINT_LIMITS.PHOTO_ARRAY_MAX));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const mapLiveGpsError = (reason?: string): string => {
    if (reason === 'denied') return xt.gpsErrorDenied;
    if (reason === 'timeout') return xt.gpsErrorTimeout;
    if (reason === 'insecure_context') return xt.gpsErrorInsecure;
    if (reason === 'unsupported') return xt.gpsErrorUnsupported;
    return xt.gpsErrorUnavailable;
  };

  const applyReverseGeocodedListingAddress = async (lat: number, lng: number) => {
    setResolvingListingAddr(true);
    try {
      const addr = await reverseGeocodeCoords(lat, lng);
      const nextState = normalizeStateName(addr.state);
      setListingState(INDIA_STATES.includes(nextState) ? nextState : 'Other');
      if (nextState === 'Karnataka') {
        const normDist = normalizeKarnatakaDistrict(addr.district);
        if (isKarnatakaDistrict(normDist)) {
          setListingDistrict(normDist);
        }
      } else if (addr.district) {
        setListingDistrict(addr.district);
      }
      const villageText = [addr.village, addr.district, addr.state].filter(Boolean).join(', ');
      if (villageText) {
        setListingVillage(villageText.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX));
      } else if (addr.formattedAddress) {
        setListingVillage(addr.formattedAddress.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX));
      }
      setListingGpsError(null);
      setListingGpsMsg(`${xt.gpsAttachedMsg}: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    } catch {
      setListingGpsError(xt.reverseGeocodeError);
      setListingGpsMsg(`${xt.gpsAttachedMsg}: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    } finally {
      setResolvingListingAddr(false);
    }
  };

  const handleCaptureListingGps = async () => {
    setListingGpsLoading(true);
    setListingGpsError(null);
    setListingGpsMsg(xt.gpsDetectingAddress);
    const result = await detectLiveFarmGps();
    setListingGpsLoading(false);
    if (!result.coords) {
      setListingGpsMsg(null);
      setListingGpsError(mapLiveGpsError(result.errorReason));
      return;
    }

    setSelectedListingAddressId('');
    setCustomLat(result.coords.lat);
    setCustomLng(result.coords.lng);
    setListingGpsConfirmed(false);
    setShowListingMapPicker(true);
    await applyReverseGeocodedListingAddress(result.coords.lat, result.coords.lng);
  };

  const handleListingMapCoordsChange = async (coords: { lat: number; lng: number }) => {
    setSelectedListingAddressId('');
    setCustomLat(coords.lat);
    setCustomLng(coords.lng);
    setListingGpsConfirmed(false);
    setListingGpsError(null);
    await applyReverseGeocodedListingAddress(coords.lat, coords.lng);
  };

  const handleSelectListingMapPlace = (place: LocationSearchResult) => {
    setSelectedListingAddressId('');
    setCustomLat(place.lat);
    setCustomLng(place.lng);
    setListingGpsConfirmed(false);
    setListingGpsError(null);
    setShowListingMapPicker(true);
    const nextState = normalizeStateName(place.state);
    setListingState(INDIA_STATES.includes(nextState) ? nextState : 'Other');
    if (nextState === 'Karnataka') {
      const normDist = normalizeKarnatakaDistrict(place.district);
      if (isKarnatakaDistrict(normDist)) {
        setListingDistrict(normDist);
      }
    } else if (place.district) {
      setListingDistrict(place.district);
    }
    const villageText = [place.village, place.district].filter(Boolean).join(', ');
    if (villageText) {
      setListingVillage(villageText.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX));
    } else if (place.formattedAddress) {
      setListingVillage(place.formattedAddress.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX));
    }
    setListingGpsMsg(`${xt.gpsAttachedMsg}: ${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}`);
  };

  const handleConfirmListingMapLocation = () => {
    setListingGpsConfirmed(true);
    setListingGpsError(null);
    if (customLat !== null && customLng !== null) {
      setListingGpsMsg(`${xt.locationConfirmedBadge}: ${customLat.toFixed(5)}, ${customLng.toFixed(5)}`);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMode) return;
    setSaving(true);
    setFormError(null);

    try {
      const chosenAddr = providerAddresses.find((a) => a.id === selectedListingAddressId) ?? null;
      const resolvedDistrict =
        listingDistrict.trim() || chosenAddr?.district || LOCATION_HUBS[0].district;
      const hub =
        LOCATION_HUBS.find((h) => h.district.toLowerCase() === resolvedDistrict.toLowerCase()) ??
        LOCATION_HUBS[0];

      const hrNum = Math.max(0, Number(pricePerHour) || 0);
      const acNum = Math.max(0, Number(pricePerAcre) || 0);
      const dayNum = Math.max(0, Number(pricePerDay) || 0);

      const resolvedPrimaryPrice = resolveListingPrice({
        listingType: formMode,
        priceInput: primaryPriceInput,
        pricePerHour,
        pricePerAcre,
        pricePerDay,
        priceUnit,
        fallbackPrice: formMode === 'tractor' ? 0 : 500,
      });

      const resolvedLocation =
        listingVillage.trim().slice(0, BLUEPRINT_LIMITS.LOCATION_MAX) ||
        (chosenAddr
          ? formatShortAddress(chosenAddr).slice(0, BLUEPRINT_LIMITS.LOCATION_MAX)
          : '') ||
        resolvedDistrict;
      const resolvedLat = customLat ?? chosenAddr?.lat ?? hub.lat;
      const resolvedLng = customLng ?? chosenAddr?.lng ?? hub.lng;

      if (formMode === 'tractor') {
        const resolvedTitle = (title.trim() || `${brand.trim()} Tractor`).trim();
        if (resolvedTitle.length < 3) {
          throw new Error('Listing title must be at least 3 characters.');
        }
        if (description.trim().length < 5) {
          throw new Error('Description must be at least 5 characters.');
        }
        const hpNum = Math.max(0, Math.min(1000, Number(horsepowerInput) || 0));
        await onSaveService({
          existing: editing,
          listingType: 'tractor',
          categoryId: 'tractor',
          categoryName: 'Tractor',
          subcategory: subcategory.trim() || 'Farm Tractor Operations',
          title: resolvedTitle,
          brand: brand.trim(),
          horsepower: hpNum,
          tractorCategory: tractorCategory || 'Other Tractor',
          description: description.trim(),
          price: resolvedPrimaryPrice,
          priceUnit,
          pricePerHour: hrNum,
          pricePerAcre: acNum,
          pricePerDay: dayNum,
          additionalCharges: additionalCharges.trim(),
          location: resolvedLocation,
          district: resolvedDistrict,
          lat: resolvedLat,
          lng: resolvedLng,
          coverageRadiusKm: 25,
          equipmentDetails: equipmentDetails.trim(),
          licenceInfo: editing?.licenceInfo ?? '',
          imageKey,
          photoUrls,
          isAvailable,
          isDisabled,
        });
      } else {
        const catOpt = activeServiceCategoryObj;
        const resolvedCatName =
          serviceCatId === 'other_service' && customCategoryName.trim()
            ? customCategoryName.trim()
            : catOpt.name;
        const resolvedTitle = (title.trim() || resolvedCatName).trim();
        if (resolvedTitle.length < 3) {
          throw new Error('Listing title must be at least 3 characters.');
        }
        if (description.trim().length < 5) {
          throw new Error('Description must be at least 5 characters.');
        }

        await onSaveService({
          existing: editing,
          listingType: 'service',
          categoryId: serviceCatId,
          categoryName: resolvedCatName,
          subcategory: subcategory.trim() || catOpt.subcategories[0] || resolvedCatName,
          title: resolvedTitle,
          description: description.trim(),
          price: resolvedPrimaryPrice,
          priceUnit,
          pricePerHour: hrNum || (priceUnit === 'hour' ? resolvedPrimaryPrice : 0),
          pricePerAcre: acNum || (priceUnit === 'acre' ? resolvedPrimaryPrice : 0),
          pricePerDay: dayNum || (priceUnit === 'day' ? resolvedPrimaryPrice : 0),
          additionalCharges: additionalCharges.trim(),
          location: resolvedLocation,
          district: resolvedDistrict,
          lat: resolvedLat,
          lng: resolvedLng,
          coverageRadiusKm: 25,
          equipmentDetails: equipmentDetails.trim(),
          licenceInfo: editing?.licenceInfo ?? '',
          imageKey,
          photoUrls,
          isAvailable,
          isDisabled,
        });
      }

      setFormMode(null);
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save listing.');
    } finally {
      setSaving(false);
    }
  };

  const handleBookingAction = async (
    b: Booking,
    nextStatus: BookingStatus,
    reason?: string,
  ) => {
    setBusyBookingId(b.id);
    setBookingActionBanner(null);
    setBookingActionError(null);
    try {
      await onUpdateBookingStatus(b, nextStatus, reason);
      const labelMap: Record<BookingStatus, string> = {
        pending: t.bookingsView.statusPending,
        accepted: t.providerView.acceptedMsg,
        rejected: t.providerView.declinedMsg,
        active: t.providerView.startedMsg,
        completed: t.providerView.completedMsg,
        cancelled: t.bookingsView.statusCancelled,
      };
      setBookingActionBanner(labelMap[nextStatus]);
      setBookingStatusFilter(nextStatus as BookingStatusFilter);
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to update booking status.');
    } finally {
      setBusyBookingId(null);
    }
  };

  const getCoordsForBooking = (b: Booking) => {
    const matchedSvc = myServices.find((s) => s.id === b.serviceId);
    const providerHub = getHubCoordsForLocation(
      profile?.providerDistrict || profile?.district || profile?.location,
    );
    const farmerHub = getHubCoordsForLocation(b.serviceLocation);
    const hasExactFarmerGps =
      b.locationPermissionGranted === true &&
      typeof b.farmerLat === 'number' &&
      typeof b.farmerLng === 'number' &&
      Number.isFinite(b.farmerLat) &&
      Number.isFinite(b.farmerLng);
    const farmLat = hasExactFarmerGps ? (b.farmerLat as number) : farmerHub.lat;
    const farmLng = hasExactFarmerGps ? (b.farmerLng as number) : farmerHub.lng;
    const baseProviderLat = matchedSvc?.lat ?? providerHub.lat;
    const baseProviderLng = matchedSvc?.lng ?? providerHub.lng;
    const existing = trackingByBooking[b.id];
    const sameSpot =
      Math.abs(baseProviderLat - farmLat) < 0.002 &&
      Math.abs(baseProviderLng - farmLng) < 0.002;
    return {
      hasExactFarmerGps,
      providerLat: existing?.providerLat ?? (sameSpot ? baseProviderLat + 0.035 : baseProviderLat),
      providerLng: existing?.providerLng ?? (sameSpot ? baseProviderLng + 0.035 : baseProviderLng),
      farmerLat: hasExactFarmerGps ? (existing?.farmerLat ?? farmLat) : farmLat,
      farmerLng: hasExactFarmerGps ? (existing?.farmerLng ?? farmLng) : farmLng,
    };
  };

  const handleShareLiveGps = async (b: Booking) => {
    setBusyTrackingId(b.id);
    setBookingActionError(null);
    const fallback = getCoordsForBooking(b);

    try {
      const geo = await detectLiveFarmGps();
      if (!geo.coords) {
        setBookingActionError(mapLiveGpsError(geo.errorReason));
        return;
      }
      await upsertProviderTracking({
        booking: b,
        providerLat: geo.coords.lat,
        providerLng: geo.coords.lng,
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

  const handleStopSharing = async (b: Booking) => {
    setBusyTrackingId(b.id);
    setBookingActionError(null);
    try {
      const coords = getCoordsForBooking(b);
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

  const handleListingToggleAvailable = async (svc: ServiceListing) => {
    setBusyServiceId(svc.id);
    setBookingActionError(null);
    try {
      await onToggleAvailability(svc);
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to update availability.');
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleListingToggleDisabled = async (svc: ServiceListing) => {
    setBusyServiceId(svc.id);
    setBookingActionError(null);
    try {
      await onToggleDisabled(svc);
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to update listing status.');
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleListingDelete = async (svc: ServiceListing) => {
    setBusyServiceId(svc.id);
    setBookingActionError(null);
    try {
      await onDeleteService(svc);
    } catch (err) {
      setBookingActionError(err instanceof Error ? err.message : 'Unable to delete listing.');
    } finally {
      setBusyServiceId(null);
    }
  };

  const statusFilterTabs: { key: BookingStatusFilter; label: string }[] = [
    { key: 'pending', label: xt.tabNewRequests },
    { key: 'accepted', label: xt.tabAccepted },
    { key: 'active', label: xt.tabActive },
    { key: 'completed', label: xt.tabCompleted },
    { key: 'rejected', label: xt.tabRejected },
    { key: 'cancelled', label: xt.tabCancelled },
  ];

  const renderListingCard = (svc: ServiceListing) => {
    const unitLabel = t.priceUnits[svc.priceUnit] ?? svc.priceUnit;
    const isBusySvc = busyServiceId === svc.id;
    return (
      <div
        key={svc.id}
        className={`bg-white dark:bg-[#131D17] border rounded-xl overflow-hidden flex flex-col justify-between transition-colors ${
          svc.isDisabled
            ? 'border-amber-300 dark:border-amber-700/60 opacity-85'
            : 'border-[#E2E8E4] dark:border-[#26362C]'
        }`}
      >
        <div>
          <div className="aspect-[16/10] bg-slate-100 dark:bg-[#101914] relative">
            <ServiceImage
              imageKey={svc.imageKey}
              photoUrls={svc.photoUrls}
              title={svc.title}
              categoryName={svc.categoryName}
              categoryId={svc.categoryId}
            />
            {svc.isDisabled && (
              <span className="absolute top-2.5 left-2.5 px-2.5 py-1 bg-amber-100 dark:bg-amber-950/90 border border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 rounded-md text-[11px] font-bold">
                {xt.disabledBadge}
              </span>
            )}
            {svc.horsepower ? (
              <span className="absolute top-2.5 right-2.5 px-2.5 py-1 bg-emerald-700 text-white rounded-md text-[11px] font-bold font-mono-num">
                {svc.horsepower} {xt.hpUnit}
              </span>
            ) : null}
          </div>

          <div className="p-4 space-y-1.5">
            <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">
              {svc.tractorCategory || svc.categoryName} · {svc.location}, {svc.district}
            </div>
            <h3 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">{svc.title}</h3>
            {svc.brand && (
              <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300">{svc.brand}</div>
            )}
            <div className="font-mono-num text-sm font-bold text-[#111C16] dark:text-[#EDF5EF]">
              {svc.price > 0 ? (
                <>
                  ₹{svc.price.toLocaleString('en-IN')} / {unitLabel}
                </>
              ) : (
                <span className="text-emerald-800 dark:text-emerald-300">{xt.priceOnRequestLabel}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-num text-[#4A5951] dark:text-[#9BB0A3]">
              {svc.pricePerHour ? <span>₹{svc.pricePerHour}/hr</span> : null}
              {svc.pricePerAcre ? <span>₹{svc.pricePerAcre}/acre</span> : null}
              {svc.pricePerDay ? <span>₹{svc.pricePerDay}/day</span> : null}
            </div>
            {svc.equipmentDetails && (
              <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] line-clamp-2">{svc.equipmentDetails}</p>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#E2E8E4] dark:border-[#26362C] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isBusySvc}
              onClick={() => void handleListingToggleAvailable(svc)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer disabled:opacity-50 ${
                svc.isAvailable
                  ? 'border-emerald-700/30 dark:border-emerald-700/50 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                  : 'border-[#E2E8E4] dark:border-[#26362C] bg-slate-50 dark:bg-[#101914] text-[#4A5951] dark:text-[#9BB0A3]'
              }`}
            >
              {svc.isAvailable ? t.providerView.availableStatus : t.providerView.busyStatus}
            </button>

            <button
              type="button"
              disabled={isBusySvc}
              onClick={() => void handleListingToggleDisabled(svc)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer disabled:opacity-50"
            >
              {svc.isDisabled ? (
                <>
                  <PlayCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>{xt.enableListingBtn}</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  <span>{xt.disableListingBtn}</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isBusySvc}
              onClick={() => openEditListing(svc)}
              aria-label="Edit listing"
              className="p-2 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={isBusySvc}
              onClick={() => void handleListingDelete(svc)}
              aria-label="Delete listing"
              className="p-2 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 border border-[#E2E8E4] dark:border-[#26362C] rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Provider Header — STRICTLY uses Provider Name / Business Name (Module 2) */}
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-6 space-y-4 transition-colors">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {t.marketplace.welcomeBack}, {providerDisplay} · {t.providerView.hubLabel}
            </div>
            <h1 className="text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] mt-1">{providerHeading}</h1>
            <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] mt-1">{t.providerView.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="flex items-center gap-2 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg px-3 py-2 text-sm">
              <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <select
                aria-label="Select provider dashboard language"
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
            <button
              type="button"
              onClick={onOpenProfileModal}
              className="px-4 py-2 text-sm font-medium bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer"
            >
              {t.providerView.editProfile}
            </button>
            <button
              type="button"
              onClick={openAddTractorForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{xt.addTractorBtn}</span>
            </button>
            <button
              type="button"
              onClick={openAddServiceForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#111C16] dark:bg-emerald-700 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-600 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{xt.addNewServiceBtn}</span>
            </button>
          </div>
        </div>

        {/* Zepto-style Service Base Address Bar */}
        <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">
                {activeAddress
                  ? `${xt.addressBookTitleProvider}: ${activeAddress.label}`
                  : xt.addressBookTitleProvider}
              </div>
              <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">
                {activeAddress
                  ? formatSavedAddress(activeAddress)
                  : profile?.location
                    ? `${profile.location}, ${profile.district}`
                    : xt.noAddressesSaved}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenAddressBook('list')}
            className="px-3.5 py-2 text-xs font-semibold bg-white dark:bg-[#131D17] border border-emerald-700/30 dark:border-emerald-700/50 text-emerald-900 dark:text-emerald-200 rounded-lg hover:bg-emerald-50 dark:hover:bg-[#1E2E24] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {xt.changeAddressBtn}
          </button>
        </div>
      </div>

      {/* Showcase Demo Prompt when provider dashboard is empty */}
      {myServices.length === 0 && incomingBookings.length === 0 && onLoadDemoData && (
        <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/30 dark:border-emerald-700/50 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">{xt.quickDemoTitle}</div>
            <p className="text-xs text-emerald-900 dark:text-emerald-300 mt-0.5">{xt.quickDemoHint}</p>
          </div>
          <button
            type="button"
            disabled={loadingDemo}
            onClick={() => void handleTriggerDemoData()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <Tractor className="w-3.5 h-3.5" />
            <span>{loadingDemo ? xt.loadingDemoData : xt.loadDemoDataBtn}</span>
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{xt.myEquipmentTab}</div>
          <div className="font-mono-num text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] mt-1">
            {myEquipment.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{xt.myServicesTab}</div>
          <div className="font-mono-num text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] mt-1">
            {myAgriServices.length}
          </div>
        </div>
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.providerView.pendingRequests}</div>
          <div className="font-mono-num text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">
            {bookingCounts.pending}
          </div>
        </div>
        <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5">
          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.providerView.completedEarnings}</div>
          <div className="font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            ₹{totalEarnings.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Main Provider Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8E4] dark:border-[#26362C] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer ${
            activeTab === 'requests'
              ? 'bg-emerald-700 text-white'
              : 'bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
          }`}
        >
          {xt.requestsTab} ({bookingCounts.pending} {xt.tabNewRequests})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('equipment')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer ${
            activeTab === 'equipment'
              ? 'bg-emerald-700 text-white'
              : 'bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
          }`}
        >
          <Tractor className="w-4 h-4" />
          <span>
            {xt.myEquipmentTab} ({myEquipment.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('services')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer ${
            activeTab === 'services'
              ? 'bg-emerald-700 text-white'
              : 'bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span>
            {xt.myServicesTab} ({myAgriServices.length})
          </span>
        </button>
      </div>

      {/* TAB 1: BOOKING MANAGEMENT (Modules 7 & 8) */}
      {activeTab === 'requests' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {statusFilterTabs.map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => setBookingStatusFilter(st.key)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  bookingStatusFilter === st.key
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white dark:bg-[#131D17] text-[#4A5951] dark:text-[#9BB0A3] border-[#E2E8E4] dark:border-[#26362C] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
                }`}
              >
                {st.label} ({bookingCounts[st.key]})
              </button>
            ))}
          </div>

          {bookingActionBanner && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/30 dark:border-emerald-700/50 rounded-xl text-xs font-medium text-emerald-900 dark:text-emerald-200">
              {bookingActionBanner}
            </div>
          )}
          {bookingActionError && (
            <div className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl text-xs font-medium text-red-800 dark:text-red-200">
              {bookingActionError}
            </div>
          )}

          {filteredBookings.length === 0 ? (
            <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-10 text-center text-sm text-[#4A5951] dark:text-[#9BB0A3]">
              {bookingStatusFilter === 'pending'
                ? t.providerView.noActiveRequests
                : t.providerView.noCompletedJobs}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((b) => {
                const unitLabel =
                  t.priceUnits[b.priceUnit as keyof typeof t.priceUnits] ?? b.priceUnit;
                const liveTrack = trackingByBooking[b.id];
                const isSharing = Boolean(liveTrack?.sharingActive);
                const coords = getCoordsForBooking(b);
                const isMapExpanded = expandedFarmMapIds[b.id] ?? (b.status === 'pending' || b.status === 'accepted');

                return (
                  <div
                    key={b.id}
                    className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                            {b.status === 'pending'
                              ? t.bookingsView.statusPending
                              : b.status === 'accepted'
                                ? t.bookingsView.statusAccepted
                                : b.status === 'active'
                                  ? t.bookingsView.statusActive
                                  : b.status === 'completed'
                                    ? t.bookingsView.statusCompleted
                                    : b.status === 'rejected'
                                      ? t.bookingsView.statusRejected
                                      : t.bookingsView.statusCancelled}
                          </span>
                          <span className="text-[#4A5951] dark:text-[#9BB0A3]">·</span>
                          <span className="text-[#4A5951] dark:text-[#9BB0A3]">
                            {b.categoryName}
                            {b.serviceType &&
                            b.serviceType !== 'other' &&
                            b.serviceType.toLowerCase() !== b.categoryName.toLowerCase()
                              ? ` (${b.serviceType})`
                              : ''}
                          </span>
                          <span className="text-[#4A5951] dark:text-[#9BB0A3]">·</span>
                          <span className="font-mono-num text-[#4A5951] dark:text-[#9BB0A3]">
                            {xt.bookingIdLabel}: {b.id}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">{b.serviceTitle}</h3>
                        {b.equipmentDetails && (
                          <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{b.equipmentDetails}</p>
                        )}
                        {(() => {
                          const detailEntries = formatBookingDetailsEntries(b);
                          if (detailEntries.length === 0) return null;
                          return (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {detailEntries.map((entry) => (
                                <span
                                  key={entry.label}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/20 dark:border-emerald-700/40 text-[11px] text-emerald-950 dark:text-emerald-100"
                                >
                                  <span className="text-[#4A5951] dark:text-[#9BB0A3]">{entry.label}:</span>
                                  <strong className="font-semibold">{entry.value}</strong>
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                        <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3] flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                          <span className="inline-flex items-center gap-1.5">
                            {t.providerView.farmerLabel}:{' '}
                            <strong className="text-[#111C16] dark:text-[#EDF5EF]">{b.farmerName}</strong>
                            {b.farmerPhone && b.farmerPhone !== 'Not provided' && (
                              <a
                                href={`tel:${b.farmerPhone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-semibold hover:underline"
                              >
                                <Phone className="w-3 h-3" />
                                <span className="font-mono-num">{b.farmerPhone}</span>
                              </a>
                            )}
                          </span>
                          <span>
                            {t.providerView.dateLabel}:{' '}
                            <strong className="font-mono-num text-[#111C16] dark:text-[#EDF5EF]">
                              {b.scheduledDate}
                            </strong>{' '}
                            ({b.scheduledTime})
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                            <span>{b.serviceLocation}</span>
                            {coords.hasExactFarmerGps ? (
                              <span className="inline-flex items-center gap-1 font-mono-num text-emerald-800 dark:text-emerald-300">
                                <ShieldCheck className="w-3 h-3" />
                                ({coords.farmerLat.toFixed(4)}, {coords.farmerLng.toFixed(4)})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#4A5951] dark:text-[#9BB0A3]">
                                <Lock className="w-3 h-3" />
                                (GPS kept private)
                              </span>
                            )}
                          </span>
                        </div>
                        {b.notes && (
                          <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] italic">
                            {t.providerView.noteLabel}: {b.notes}
                          </p>
                        )}
                        {b.rejectionReason && (
                          <p className="text-xs font-medium text-red-700 dark:text-red-400">
                            {xt.rejectedReasonPrefix}: {b.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <div className="text-left lg:text-right">
                          <div className="font-mono-num text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">
                            {b.totalAmount > 0 ? `₹${b.totalAmount.toLocaleString('en-IN')}` : xt.priceOnRequestLabel}
                          </div>
                          <div className="text-xs text-[#4A5951] dark:text-[#9BB0A3] tabular-nums">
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
                              onClick={() => {
                                setRejectTarget(b);
                                setRejectReason('');
                              }}
                              className="px-3.5 py-2 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-red-700 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                            >
                              {t.providerView.reject}
                            </button>
                            <button
                              type="button"
                              disabled={busyBookingId === b.id}
                              onClick={() => handleBookingAction(b, 'accepted')}
                              className="px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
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
                            className="px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                          >
                            {t.providerView.startService}
                          </button>
                        )}

                        {(b.status === 'accepted' || b.status === 'active') && (
                          <button
                            type="button"
                            disabled={busyBookingId === b.id}
                            onClick={() => handleBookingAction(b, 'completed')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#111C16] dark:bg-emerald-700 text-white rounded-lg hover:bg-slate-800 dark:hover:bg-emerald-600 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.providerView.markCompleted}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Farm Location Map & External Navigation Link (Permission-Gated GPS) */}
                    {b.status !== 'cancelled' && b.status !== 'rejected' && (
                      <div className="pt-3 border-t border-[#E2E8E4] dark:border-[#26362C] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {coords.hasExactFarmerGps ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedFarmMapIds((prev) => ({
                                  ...prev,
                                  [b.id]: !isMapExpanded,
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111C16] dark:text-[#EDF5EF] hover:underline cursor-pointer"
                            >
                              <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                              <span>
                                {isMapExpanded ? t.mapTracking.hideMap : t.providerView.locationLabel}
                              </span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                              <Lock className="w-3.5 h-3.5 text-[#4A5951] dark:text-[#9BB0A3]" />
                              <span>
                                Farmer shared village/land address only (GPS coordinates private)
                              </span>
                            </span>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            {coords.hasExactFarmerGps && (
                              <a
                                href={`https://www.google.com/maps/dir/?api=1&destination=${coords.farmerLat},${coords.farmerLng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#101914] border border-emerald-700/30 dark:border-emerald-700/50 text-emerald-900 dark:text-emerald-200 rounded-lg hover:bg-emerald-50 dark:hover:bg-[#1E2E24]"
                              >
                                <Navigation className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                                <span>{xt.navigateOnMap}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}

                            {(b.status === 'accepted' || b.status === 'active') && (
                              <button
                                type="button"
                                disabled={busyTrackingId === b.id}
                                onClick={() =>
                                  isSharing ? handleStopSharing(b) : handleShareLiveGps(b)
                                }
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer ${
                                  isSharing
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/40 dark:border-emerald-700/60 text-emerald-900 dark:text-emerald-200'
                                    : 'bg-emerald-700 text-white hover:bg-emerald-800'
                                }`}
                              >
                                <LocateFixed className="w-3.5 h-3.5" />
                                <span>
                                  {isSharing
                                    ? t.mapTracking.sharingGpsNow
                                    : t.mapTracking.shareMyGps}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>

                        {coords.hasExactFarmerGps && isMapExpanded && (
                          <FarmLocationPreviewMap
                            t={t}
                            lat={coords.farmerLat}
                            lng={coords.farmerLng}
                            label={`${b.farmerName} — ${b.serviceLocation}`}
                            heightClass="h-[180px]"
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: MY EQUIPMENT (Module 4: Multiple Tractors & Equipment) */}
      {activeTab === 'equipment' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#111C16] dark:text-[#EDF5EF]">
              {xt.myEquipmentTab} ({myEquipment.length})
            </h2>
            <button
              type="button"
              onClick={openAddTractorForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{xt.addTractorBtn}</span>
            </button>
          </div>

          {myEquipment.length === 0 ? (
            <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF]">{t.providerView.noServicesYet}</p>
              <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.providerView.noServicesHint}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {myEquipment.map(renderListingCard)}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: MY SERVICES (Module 5: Multiple Agricultural Services) */}
      {activeTab === 'services' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#111C16] dark:text-[#EDF5EF]">
              {xt.myServicesTab} ({myAgriServices.length})
            </h2>
            <button
              type="button"
              onClick={openAddServiceForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{xt.addNewServiceBtn}</span>
            </button>
          </div>

          {myAgriServices.length === 0 ? (
            <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF]">{t.providerView.noServicesYet}</p>
              <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.providerView.noServicesHint}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {myAgriServices.map(renderListingCard)}
            </div>
          )}
        </section>
      )}

      {/* Optional Rejection Reason Modal (Module 8) */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">{xt.rejectionReasonTitle}</h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">
              {rejectTarget.serviceTitle} — {rejectTarget.farmerName} ({rejectTarget.scheduledDate})
            </p>
            <div className="flex justify-end">
              <VoiceMicButton
                compact
                language={language}
                currentValue={rejectReason}
                onTextChange={setRejectReason}
                maxLength={300}
              />
            </div>
            <textarea
              rows={3}
              maxLength={300}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder={xt.rejectionReasonPlaceholder}
              className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-3.5 py-2 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer"
              >
                {t.bookingsView.cancelLabel}
              </button>
              <button
                type="button"
                disabled={busyBookingId === rejectTarget.id}
                onClick={async () => {
                  const target = rejectTarget;
                  const reasonText = rejectReason.trim();
                  setRejectTarget(null);
                  await handleBookingAction(target, 'rejected', reasonText);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg hover:bg-red-800 cursor-pointer"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>{xt.confirmRejectBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Tractor OR Service Modal (Modules 4 & 5) */}
      {formMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 flex items-center justify-center p-3 sm:p-4"
        >
          <form
            onSubmit={handleSubmitForm}
            className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E4] dark:border-[#26362C]">
              <div>
                <h3 className="text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">
                  {formMode === 'tractor'
                    ? editing
                      ? xt.editEquipmentTitle
                      : xt.addTractorBtn
                    : editing
                      ? t.providerForm.editTitle
                      : xt.addNewServiceBtn}
                </h3>
                <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">{t.providerForm.formSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormMode(null);
                  setEditing(null);
                }}
                className="p-1.5 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-800 dark:text-red-200">
                {formError}
              </div>
            )}

            {formMode === 'tractor' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {t.providerForm.listingTitleLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Mahindra Arjun Novo 605 DI-i"
                    className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {xt.brandLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g., Mahindra, John Deere, Swaraj, Kubota"
                    className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {xt.tractorCategoryLabel}
                  </label>
                  <select
                    value={tractorCategory}
                    onChange={(e) => {
                      const next = e.target.value;
                      setTractorCategory(next);
                      const found = TRACTOR_CATEGORIES.find((c) => c.id === next);
                      if (found && !horsepowerInput) {
                        setHorsepowerInput(String(found.suggestedHp));
                      }
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                  >
                    {TRACTOR_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {xt.hpLabel}
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    required
                    value={horsepowerInput}
                    onChange={(e) => setHorsepowerInput(e.target.value)}
                    placeholder="Enter any HP (e.g., 28, 42, 57, 75)"
                    className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm font-mono-num"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {t.providerForm.categoryLabel}
                  </label>
                  <select
                    value={serviceCatId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setServiceCatId(nextId);
                      const opt = PROVIDER_SERVICE_CATEGORIES.find((c) => c.id === nextId);
                      if (opt) {
                        setSubcategory(opt.subcategories[0]);
                        setPriceUnit(opt.defaultUnit);
                        setImageKey(opt.imageKey);
                        if (opt.defaultUnit === 'hour') {
                          setPricePerHour(primaryPriceInput);
                          setPricePerAcre('');
                          setPricePerDay('');
                        } else if (opt.defaultUnit === 'acre') {
                          setPricePerAcre(primaryPriceInput);
                          setPricePerHour('');
                          setPricePerDay('');
                        } else if (opt.defaultUnit === 'day') {
                          setPricePerDay(primaryPriceInput);
                          setPricePerHour('');
                          setPricePerAcre('');
                        } else {
                          setPricePerHour('');
                          setPricePerAcre('');
                          setPricePerDay('');
                        }
                      }
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                  >
                    {PROVIDER_SERVICE_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {t.providerForm.subcategoryLabel}
                  </label>
                  {serviceCatId === 'other_service' ? (
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={customCategoryName}
                      onChange={(e) => setCustomCategoryName(e.target.value)}
                      placeholder={xt.customServiceLabel}
                      className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
                    />
                  ) : (
                    <select
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                    >
                      {activeServiceCategoryObj.subcategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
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
                    className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
                  />
                </div>
              </div>
            )}

            {/* Multi-Rate Pricing Section (All pricing fields optional for equipment) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-3.5">
              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {xt.pricePerHourLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  value={pricePerHour}
                  onChange={(e) => setPricePerHour(e.target.value)}
                  placeholder={xt.optionalPriceLabel}
                  className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {xt.pricePerAcreLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  value={pricePerAcre}
                  onChange={(e) => setPricePerAcre(e.target.value)}
                  placeholder={xt.optionalPriceLabel}
                  className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {xt.pricePerDayLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  value={pricePerDay}
                  onChange={(e) => setPricePerDay(e.target.value)}
                  placeholder={xt.optionalPriceLabel}
                  className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {t.providerForm.unitLabel}
                </label>
                <select
                  value={priceUnit}
                  onChange={(e) => {
                    const nextUnit = e.target.value as PriceUnit;
                    setPriceUnit(nextUnit);
                    if (nextUnit === 'hour' && Number(pricePerHour) > 0) {
                      setPrimaryPriceInput(pricePerHour);
                    } else if (nextUnit === 'acre' && Number(pricePerAcre) > 0) {
                      setPrimaryPriceInput(pricePerAcre);
                    } else if (nextUnit === 'day' && Number(pricePerDay) > 0) {
                      setPrimaryPriceInput(pricePerDay);
                    }
                  }}
                  className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                >
                  {PRICE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {t.providerForm.perUnitLabels[u]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {t.providerForm.priceLabel}
                  {formMode === 'tractor' && (
                    <span className="ml-1 text-[11px] font-normal text-[#4A5951] dark:text-[#9BB0A3]">
                      ({xt.optionalPriceLabel})
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  min={formMode === 'tractor' ? 0 : 1}
                  required={formMode !== 'tractor'}
                  value={primaryPriceInput}
                  placeholder={formMode === 'tractor' ? xt.optionalPriceLabel : '900'}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setPrimaryPriceInput(raw);
                    if (priceUnit === 'hour') setPricePerHour(raw);
                    if (priceUnit === 'acre') setPricePerAcre(raw);
                    if (priceUnit === 'day') setPricePerDay(raw);
                  }}
                  className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {xt.additionalChargesLabel}
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={additionalCharges}
                  onChange={(e) => setAdditionalCharges(e.target.value)}
                  placeholder="e.g., Operator included; extra fuel >10km"
                  className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
                />
              </div>
            </div>

            {/* Service Base Address Selector (State + all 31 Karnataka Districts + Live GPS + Movable Pin) */}
            <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                  {xt.addressBookTitleProvider}
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAddressBook('add')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{xt.addProviderAddressBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={listingGpsLoading || resolvingListingAddr}
                    onClick={handleCaptureListingGps}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-[#131D17] border border-emerald-700/30 dark:border-emerald-700/50 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-[#1E2E24] disabled:opacity-50 cursor-pointer"
                  >
                    <LocateFixed className="w-3 h-3" />
                    <span>{listingGpsLoading ? xt.gpsDetecting : xt.detectLocationBtn}</span>
                  </button>
                </div>
              </div>

              {providerAddresses.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {providerAddresses.map((addr) => {
                    const selected = selectedListingAddressId === addr.id;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setSelectedListingAddressId(addr.id);
                          const norm = isKarnatakaDistrict(addr.district)
                            ? addr.district
                            : normalizeKarnatakaDistrict(addr.district);
                          setListingState(!addr.district || isKarnatakaDistrict(norm) ? 'Karnataka' : 'Other');
                          setListingDistrict(isKarnatakaDistrict(norm) ? norm : addr.district);
                          setListingVillage(formatShortAddress(addr));
                          setCustomLat(addr.lat);
                          setCustomLng(addr.lng);
                          setListingGpsError(null);
                          setListingGpsConfirmed(true);
                        }}
                        className={`text-left p-2.5 rounded-lg border cursor-pointer ${
                          selected
                            ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 ring-1 ring-emerald-700'
                            : 'border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#131D17] hover:bg-slate-50 dark:hover:bg-[#1E2E24]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">{addr.label}</div>
                        <div className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3] truncate mt-0.5">
                          {formatShortAddress(addr)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#4A5951] dark:text-[#9BB0A3] mb-1">
                    {xt.stateLabel}
                  </label>
                  <select
                    value={listingState}
                    onChange={(e) => {
                      const nextState = e.target.value;
                      setSelectedListingAddressId('');
                      setListingState(nextState);
                      if (nextState === 'Karnataka' && !isKarnatakaDistrict(listingDistrict)) {
                        setListingDistrict(LOCATION_HUBS[0].district);
                      } else if (nextState !== 'Karnataka' && isKarnatakaDistrict(listingDistrict)) {
                        setListingDistrict('');
                      }
                      setCustomLat(null);
                      setCustomLng(null);
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                  >
                    {INDIA_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4A5951] dark:text-[#9BB0A3] mb-1">
                    {xt.districtLabel}
                  </label>
                  {listingState === 'Karnataka' ? (
                    <select
                      value={isKarnatakaDistrict(listingDistrict) ? listingDistrict : ''}
                      onChange={(e) => {
                        setSelectedListingAddressId('');
                        setListingDistrict(e.target.value);
                        setCustomLat(null);
                        setCustomLng(null);
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                    >
                      <option value="">{xt.selectDistrictPlaceholder}</option>
                      {KARNATAKA_DISTRICTS.map((dist) => (
                        <option key={dist} value={dist}>
                          {dist}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      maxLength={80}
                      value={listingDistrict}
                      onChange={(e) => {
                        setSelectedListingAddressId('');
                        setListingDistrict(e.target.value);
                        setCustomLat(null);
                        setCustomLng(null);
                      }}
                      placeholder={xt.districtPlaceholderOther}
                      className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#4A5951] dark:text-[#9BB0A3] mb-1">
                    {xt.villageLabel}
                  </label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                    value={listingVillage}
                    onChange={(e) => {
                      setSelectedListingAddressId('');
                      setListingVillage(e.target.value);
                    }}
                    placeholder={t.providerForm.locationHubLabel}
                    className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                  />
                </div>
              </div>

              {listingGpsError && (
                <div className="p-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{listingGpsError}</span>
                </div>
              )}

              {listingGpsMsg && !listingGpsError && (
                <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  {listingGpsMsg}
                </p>
              )}

              {(() => {
                const hubForDist =
                  LOCATION_HUBS.find(
                    (h) => h.district.toLowerCase() === listingDistrict.trim().toLowerCase(),
                  ) ?? LOCATION_HUBS[0];
                const mapLat = customLat ?? hubForDist.lat;
                const mapLng = customLng ?? hubForDist.lng;
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-mono-num text-emerald-800 dark:text-emerald-300">
                        {customLat !== null && customLng !== null
                          ? `GPS: ${customLat.toFixed(5)}, ${customLng.toFixed(5)}`
                          : xt.adjustMarkerHint}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!showListingMapPicker && (customLat === null || customLng === null)) {
                            setCustomLat(hubForDist.lat);
                            setCustomLng(hubForDist.lng);
                          }
                          setShowListingMapPicker((v) => !v);
                        }}
                        className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
                      >
                        {showListingMapPicker ? t.mapTracking.hideMap : xt.adjustMarkerHint}
                      </button>
                    </div>

                    {showListingMapPicker && (
                      <FarmLocationPickerMap
                        t={t}
                        language={language}
                        lat={mapLat}
                        lng={mapLng}
                        label={listingVillage || listingDistrict || xt.addressBookTitleProvider}
                        confirmed={listingGpsConfirmed}
                        resolvingAddress={resolvingListingAddr}
                        onCoordsChange={handleListingMapCoordsChange}
                        onSelectPlace={handleSelectListingMapPlace}
                        onConfirmLocation={handleConfirmListingMapLocation}
                        heightClass="h-[220px]"
                      />
                    )}
                  </div>
                );
              })()}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
                  {t.bookingModal.equipmentSpecs}
                </label>
                <VoiceMicButton
                  compact
                  language={language}
                  currentValue={equipmentDetails}
                  onTextChange={setEquipmentDetails}
                  maxLength={300}
                />
              </div>
              <input
                type="text"
                maxLength={300}
                value={equipmentDetails}
                onChange={(e) => setEquipmentDetails(e.target.value)}
                placeholder="e.g., 4WD, 7-ft rotavator, cultivator, seed drill included"
                className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
                  {t.providerForm.descriptionLabel}
                </label>
                <VoiceMicButton
                  compact
                  language={language}
                  currentValue={description}
                  onTextChange={setDescription}
                  maxLength={1000}
                />
              </div>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.providerForm.descriptionPlaceholder}
                className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-[#4A5951] dark:placeholder:text-[#9BB0A3]/70 rounded-lg text-sm"
              />
            </div>

            {/* Multiple Photo Upload (Module 4 & 5) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
                  {xt.uploadPhotosLabel}
                </label>
                <span className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3]">{xt.photosHint}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {photoUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative w-20 h-16 rounded-lg overflow-hidden border border-[#E2E8E4] dark:border-[#26362C]"
                  >
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotoUrls((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove photo"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {photoUrls.length < BLUEPRINT_LIMITS.PHOTO_ARRAY_MAX && (
                  <label className="w-28 h-16 rounded-lg border border-dashed border-emerald-700/50 dark:border-emerald-500/50 bg-[#F7F9F7] dark:bg-[#101914] flex flex-col items-center justify-center text-[11px] font-medium text-emerald-800 dark:text-emerald-300 cursor-pointer hover:bg-emerald-50 dark:hover:bg-[#1E2E24]">
                    <ImagePlus className="w-4 h-4 mb-0.5" />
                    <span>{uploadingPhotos ? '...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingPhotos}
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-[#4A5951] dark:text-[#9BB0A3] mb-1">
                  {t.providerForm.visualLabel}
                </label>
                <select
                  value={imageKey}
                  onChange={(e) => setImageKey(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                >
                  {Object.entries(GENERATED_IMAGE_MAP).map(([k, v]) => (
                    <option key={k} value={k}>
                      {t.providerForm.visualLabels[k] ?? v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="flex items-center gap-2 text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="rounded border-slate-300 dark:border-[#26362C] text-emerald-700"
                />
                <span>{t.providerForm.availableCheckbox}</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDisabled}
                  onChange={(e) => setIsDisabled(e.target.checked)}
                  className="rounded border-slate-300 dark:border-[#26362C] text-amber-600"
                />
                <span>{xt.disableListingBtn}</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E2E8E4] dark:border-[#26362C]">
              <button
                type="button"
                onClick={() => {
                  setFormMode(null);
                  setEditing(null);
                }}
                className="px-4 py-2 text-sm font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] cursor-pointer"
              >
                {t.providerForm.cancelButton}
              </button>
              <button
                type="submit"
                disabled={saving || uploadingPhotos}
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
