import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Tractor } from 'lucide-react';
import { AddressBookModal, type AddressDraftInput } from './components/AddressBookModal';
import { AdminConsoleView } from './components/AdminConsoleView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FarmerBookingsView } from './components/FarmerBookingsView';
import { LoginGateView, OnboardingRoleSelection } from './components/LoginGateView';
import { MarketplaceView } from './components/MarketplaceView';
import { NotificationsModal, ProfileModal } from './components/ProfileAndNotificationsModal';
import { ProviderHubView } from './components/ProviderHubView';
import { AppView, TopNav } from './components/TopNav';
import { DEFAULT_CATEGORIES, LOCATION_HUBS, LocationHub, SAMPLE_MARKETPLACE_SERVICES } from './data/catalog';
import {
  DEMO_FARMER_DIGITS,
  DEMO_FARMER_PHONE,
  DEMO_PROVIDER_CONTACTS,
  DEMO_PROVIDER_DIGITS,
  DEMO_PROVIDER_PHONE,
  DEMO_REVIEWS,
  buildDemoFarmerDataset,
  buildDemoFarmerWorkspace,
  buildDemoProviderDataset,
  buildDemoProviderWorkspace,
} from './data/demoData';
import { EXTRA_TRANSLATIONS } from './data/extraTranslations';
import { TRANSLATIONS } from './data/i18n';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  adminResolveReport,
  adminSaveCategory,
  adminSeedCatalog,
  adminToggleServiceActive,
  adminUpdateProviderVerification,
  checkIsAdmin,
  clearAllUserBookings,
  createBookingWithNotification,
  createOrUpdateService,
  deleteUserAddress,
  ensureServiceDocInFirestore,
  fetchActiveServices,
  fetchAllBookingsAdmin,
  fetchAllReportsAdmin,
  fetchAllServicesAdmin,
  fetchAllUsersAdmin,
  fetchCategories,
  fetchFarmerBookings,
  fetchNotifications,
  fetchProviderBookings,
  fetchProviderServices,
  fetchReviews,
  fetchUserAddresses,
  fetchUserProfile,
  makeId,
  markNotificationRead,
  removeService,
  saveUserAddress,
  saveUserProfile,
  seedDemoWorkspaceForFirebaseUser,
  setDefaultUserAddress,
  submitReport,
  submitReviewAtomic,
  subscribeToActiveServices,
  subscribeToFarmerBookings,
  subscribeToNotifications,
  subscribeToProviderBookings,
  toggleServiceAvailability,
  toggleServiceDisabled,
  updateBookingStatusWithNotification,
} from './services/firestoreService';
import {
  AppNotification,
  BLUEPRINT_LIMITS,
  Booking,
  BookingStatus,
  ListingType,
  PreferredLanguage,
  PriceUnit,
  Report,
  ReportStatus,
  Review,
  SavedAddress,
  ServiceBookingDetails,
  ServiceBookingType,
  ServiceCategory,
  ServiceListing,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VerificationStatus,
  formatSavedAddress,
  formatShortAddress,
  getAllowedRolesForProfile,
  getBookingTypeForService,
  getFarmerNameForProfile,
  getProviderNameForProfile,
  sanitizeServiceDetails,
} from './types/marketplace';

function getStoredLanguage(): PreferredLanguage {
  try {
    const saved = window.localStorage.getItem('agriconnect_lang');
    if (saved === 'English' || saved === 'Kannada' || saved === 'Hindi' || saved === 'Telugu') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'English';
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits;
}

interface LocalPhoneWorkspace {
  profile: UserProfile;
  privateInfo: UserPrivateInfo;
  addresses?: SavedAddress[];
  activeAddressId?: string;
  services: ServiceListing[];
  bookings: Booking[];
  reviews: Review[];
  notifications: AppNotification[];
}

function readLocalPhoneWorkspace(phone: string): LocalPhoneWorkspace | null {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return null;
  try {
    const raw = window.localStorage.getItem(`agriconnect_phone_ws_${digits}`);
    return raw ? (JSON.parse(raw) as LocalPhoneWorkspace) : null;
  } catch {
    return null;
  }
}

function writeLocalPhoneWorkspace(phone: string, ws: LocalPhoneWorkspace): void {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return;
  try {
    window.localStorage.setItem(`agriconnect_phone_ws_${digits}`, JSON.stringify(ws));
  } catch {
    // ignore storage errors
  }
}

function readAllLocalProviderWorkspaces(): { phoneDigits: string; ws: LocalPhoneWorkspace }[] {
  const result: { phoneDigits: string; ws: LocalPhoneWorkspace }[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith('agriconnect_phone_ws_')) continue;
      const phoneDigits = k.replace('agriconnect_phone_ws_', '');
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as LocalPhoneWorkspace;
      if (parsed && parsed.profile) {
        result.push({ phoneDigits, ws: parsed });
      }
    }
  } catch {
    // ignore storage errors
  }
  return result;
}

function readFirebaseDemoBookings(uid: string): Booking[] {
  try {
    const raw = window.localStorage.getItem(`agriconnect_fb_demo_bookings_${uid}`);
    return raw ? (JSON.parse(raw) as Booking[]) : [];
  } catch {
    return [];
  }
}

function writeFirebaseDemoBookings(uid: string, bookings: Booking[]): void {
  try {
    window.localStorage.setItem(`agriconnect_fb_demo_bookings_${uid}`, JSON.stringify(bookings));
  } catch {
    // ignore storage errors
  }
}

function ensureDemoProviderFullCatalog(
  ws: LocalPhoneWorkspace,
  language: PreferredLanguage,
): LocalPhoneWorkspace {
  const digits = normalizePhoneDigits(ws.privateInfo.providerPhone || ws.privateInfo.phone || '');
  if (digits !== DEMO_PROVIDER_DIGITS && ws.profile.uid !== `phone_${DEMO_PROVIDER_DIGITS}`) {
    return ws;
  }
  const fullProv = buildDemoProviderWorkspace(language);
  const existingIds = new Set(ws.services.map((s) => s.id));
  const missingSvcs = fullProv.services.filter((s) => !existingIds.has(s.id));
  if (missingSvcs.length === 0) return ws;
  const upgraded: LocalPhoneWorkspace = {
    ...ws,
    services: [...ws.services, ...missingSvcs],
  };
  writeLocalPhoneWorkspace(DEMO_PROVIDER_PHONE, upgraded);
  return upgraded;
}

const BOOKINGS_RESET_KEY = 'agriconnect_bookings_reset_v1';

function clearAllLocalBookingsData(): void {
  try {
    const keysToCheck: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k) keysToCheck.push(k);
    }
    keysToCheck.forEach((k) => {
      if (k.startsWith('agriconnect_local_tracking_') || k.startsWith('agriconnect_fb_demo_bookings_')) {
        window.localStorage.removeItem(k);
      } else if (k.startsWith('agriconnect_phone_ws_')) {
        const raw = window.localStorage.getItem(k);
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as LocalPhoneWorkspace;
          window.localStorage.setItem(
            k,
            JSON.stringify({
              ...parsed,
              bookings: [],
              reviews: [],
              notifications: [],
            }),
          );
        } catch {
          // ignore malformed local workspace
        }
      }
    });
  } catch {
    // ignore storage errors
  }
}

function getStoredOtpVerified(): boolean {
  try {
    return (
      window.sessionStorage.getItem('agriconnect_otp_verified') === 'true' ||
      window.localStorage.getItem('agriconnect_session_otp_verified') === 'true'
    );
  } catch {
    return false;
  }
}

function getStoredActivePhone(): string {
  try {
    return (
      window.sessionStorage.getItem('agriconnect_active_phone') ||
      window.localStorage.getItem('agriconnect_session_phone') ||
      ''
    );
  } catch {
    return '';
  }
}

function persistPhoneSession(phone: string, verified: boolean): void {
  try {
    if (verified && phone) {
      window.sessionStorage.setItem('agriconnect_active_phone', phone);
      window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
      window.localStorage.setItem('agriconnect_session_phone', phone);
      window.localStorage.setItem('agriconnect_session_otp_verified', 'true');
    } else if (verified) {
      window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
    } else {
      window.sessionStorage.removeItem('agriconnect_active_phone');
      window.sessionStorage.removeItem('agriconnect_otp_verified');
      window.localStorage.removeItem('agriconnect_session_phone');
      window.localStorage.removeItem('agriconnect_session_otp_verified');
    }
  } catch {
    // ignore storage errors
  }
}

function getStoredPendingLoginRole(): OnboardingRoleSelection | null {
  try {
    const val = window.sessionStorage.getItem('agriconnect_pending_login_role');
    return val === 'farmer' || val === 'provider' ? val : null;
  } catch {
    return null;
  }
}

function AgriConnectApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [otpVerified, setOtpVerified] = useState<boolean>(getStoredOtpVerified);
  const [activePhone, setActivePhone] = useState<string>(getStoredActivePhone);
  const [loginSelectedRole, setLoginSelectedRole] = useState<UserRole>(() => {
    const stored = getStoredPendingLoginRole();
    return stored === 'provider' ? 'provider' : 'farmer';
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [activeAddressId, setActiveAddressId] = useState<string | null>(null);
  const [language, setLanguage] = useState<PreferredLanguage>(getStoredLanguage);

  const [activeView, setActiveView] = useState<AppView>('marketplace');
  const [selectedHub, setSelectedHub] = useState<LocationHub>(LOCATION_HUBS[0]);

  const [categories, setCategories] = useState<ServiceCategory[]>(DEFAULT_CATEGORIES);
  const [services, setServices] = useState<ServiceListing[]>([]);
  const [dbServiceIds, setDbServiceIds] = useState<Set<string>>(new Set());
  const [usingFallbackCatalog, setUsingFallbackCatalog] = useState(false);
  const [reviews, setReviews] = useState<Review[]>(DEMO_REVIEWS);

  const [farmerBookings, setFarmerBookings] = useState<Booking[]>([]);
  const [providerServices, setProviderServices] = useState<ServiceListing[]>([]);
  const [providerBookings, setProviderBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminCategories, setAdminCategories] = useState<ServiceCategory[]>(DEFAULT_CATEGORIES);
  const [adminServices, setAdminServices] = useState<ServiceListing[]>([]);
  const [adminBookings, setAdminBookings] = useState<Booking[]>([]);
  const [adminReports, setAdminReports] = useState<Report[]>([]);

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showAddressBookModal, setShowAddressBookModal] = useState(false);
  const [addressBookInitialView, setAddressBookInitialView] = useState<'list' | 'add'>('list');
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const t = TRANSLATIONS[language];
  const xt = EXTRA_TRANSLATIONS[language];

  const roleAddresses = useMemo(
    () => (profile ? savedAddresses.filter((a) => a.roleType === profile.role) : []),
    [savedAddresses, profile],
  );
  const activeAddress = useMemo(
    () =>
      roleAddresses.find((a) => a.id === activeAddressId) ||
      roleAddresses.find((a) => a.isDefault) ||
      roleAddresses[0] ||
      null,
    [roleAddresses, activeAddressId],
  );

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const handleLanguageChange = useCallback(
    async (nextLang: PreferredLanguage) => {
      setLanguage(nextLang);
      try {
        window.localStorage.setItem('agriconnect_lang', nextLang);
      } catch {
        // ignore
      }
      if (user && profile) {
        try {
          await saveUserProfile({
            uid: user.uid,
            existingProfile: profile,
            displayName: profile.displayName,
            photoUrl: profile.photoUrl,
            role: profile.role,
            allowedRoles: getAllowedRolesForProfile(profile),
            farmerDisplayName: profile.farmerDisplayName,
            farmerLocation: profile.farmerLocation,
            farmerDistrict: profile.farmerDistrict,
            providerDisplayName: profile.providerDisplayName,
            providerPhotoUrl: profile.providerPhotoUrl,
            providerLocation: profile.providerLocation,
            providerDistrict: profile.providerDistrict,
            location: profile.location,
            district: profile.district,
            preferredLanguage: nextLang,
            businessName: profile.businessName,
            verificationStatus: profile.verificationStatus,
            serviceRadiusKm: profile.serviceRadiusKm,
            licenceNumber: profile.licenceNumber,
            email: privateInfo?.email ?? user.email ?? '',
            phone: privateInfo?.phone ?? '',
            providerPhone: privateInfo?.providerPhone ?? privateInfo?.phone ?? '',
            address: privateInfo?.address ?? '',
          });
          setProfile((prev) => (prev ? { ...prev, preferredLanguage: nextLang } : prev));
        } catch (err) {
          console.error('Failed to persist language:', err);
        }
      } else if (!user && profile && activePhone) {
        const updated = { ...profile, preferredLanguage: nextLang };
        setProfile(updated);
        const ws = readLocalPhoneWorkspace(activePhone);
        if (ws) {
          writeLocalPhoneWorkspace(activePhone, { ...ws, profile: updated });
        }
      }
    },
    [user, profile, privateInfo, activePhone],
  );

  const applyLocalWorkspace = useCallback((ws: LocalPhoneWorkspace) => {
    setProfile(ws.profile);
    setPrivateInfo(ws.privateInfo);
    const localAddrs = ws.addresses ?? [];
    setSavedAddresses(localAddrs);
    const roleAddrs = localAddrs.filter((a) => a.roleType === ws.profile.role);
    const chosen =
      roleAddrs.find((a) => a.id === ws.activeAddressId) ||
      roleAddrs.find((a) => a.isDefault) ||
      roleAddrs[0] ||
      null;
    setActiveAddressId(chosen?.id ?? null);
    setFarmerBookings(ws.bookings.filter((b) => b.farmerId === ws.profile.uid));
    setProviderServices(ws.services);
    setProviderBookings(ws.bookings.filter((b) => b.providerId === ws.profile.uid));
    setNotifications(ws.notifications);
    const matchedHub = LOCATION_HUBS.find(
      (h) => h.district === (chosen?.district || ws.profile.district),
    );
    if (matchedHub) setSelectedHub(matchedHub);
    if (ws.profile.preferredLanguage) {
      setLanguage(ws.profile.preferredLanguage);
    }
    if (ws.services.length > 0) {
      const localIds = new Set(ws.services.map((s) => s.id));
      setServices((prev) => [...ws.services, ...prev.filter((s) => !localIds.has(s.id))]);
    }
    if (ws.reviews.length > 0) {
      const localRevIds = new Set(ws.reviews.map((r) => r.id));
      setReviews((prev) => [...ws.reviews, ...prev.filter((r) => !localRevIds.has(r.id))]);
    }
  }, []);

  const mergeMarketplaceCatalog = useCallback(
    (dbSvcs: ServiceListing[]): ServiceListing[] => {
      const localWs = !user && activePhone ? readLocalPhoneWorkspace(activePhone) : null;
      const demoProvWs = !user ? readLocalPhoneWorkspace(DEMO_PROVIDER_PHONE) : null;
      const allLocalProviders = !user ? readAllLocalProviderWorkspaces() : [];
      const seenLocalIds = new Set<string>();
      const localSvcs: ServiceListing[] = [];

      const pushUniqueLocal = (list?: ServiceListing[]) => {
        if (!list) return;
        for (const s of list) {
          if (!seenLocalIds.has(s.id)) {
            seenLocalIds.add(s.id);
            localSvcs.push(s);
          }
        }
      };

      pushUniqueLocal(localWs?.services);
      pushUniqueLocal(demoProvWs?.services);
      for (const entry of allLocalProviders) {
        pushUniqueLocal(entry.ws.services);
      }

      const localIds = new Set(localSvcs.map((s) => s.id));
      const baseSvcs = [...localSvcs, ...dbSvcs.filter((s) => !localIds.has(s.id))];
      const baseIds = new Set(baseSvcs.map((s) => s.id));
      const coveredCats = new Set(
        baseSvcs.filter((s) => s.isActive && !s.isDisabled).map((s) => s.categoryId),
      );
      const fallbackSvcs = SAMPLE_MARKETPLACE_SERVICES.filter(
        (s) => !baseIds.has(s.id) && (dbSvcs.length === 0 || !coveredCats.has(s.categoryId)),
      );
      return [...baseSvcs, ...fallbackSvcs];
    },
    [activePhone, user],
  );

  const loadCatalog = useCallback(async () => {
    try {
      const [dbCats, dbSvcs, dbRevs] = await Promise.all([
        fetchCategories(false),
        fetchActiveServices(),
        fetchReviews(),
      ]);
      setCategories(dbCats.length > 0 ? dbCats : DEFAULT_CATEGORIES);
      setDbServiceIds(new Set(dbSvcs.map((s) => s.id)));

      const localWs = !user && activePhone ? readLocalPhoneWorkspace(activePhone) : null;
      setServices(mergeMarketplaceCatalog(dbSvcs));
      setUsingFallbackCatalog(dbSvcs.length === 0);

      const localRevs = localWs?.reviews ?? [];
      const localRevIds = new Set(localRevs.map((r) => r.id));
      const combinedRevs = [...localRevs, ...dbRevs.filter((r) => !localRevIds.has(r.id))];
      const revIds = new Set(combinedRevs.map((r) => r.id));
      setReviews([...combinedRevs, ...DEMO_REVIEWS.filter((r) => !revIds.has(r.id))]);
    } catch (err) {
      console.error('Catalog load notice:', err);
    }
  }, [activePhone, user, mergeMarketplaceCatalog]);

  // Real-time service listing subscription
  useEffect(() => {
    void loadCatalog();
    const unsubServices = subscribeToActiveServices(
      (dbSvcs) => {
        setDbServiceIds(new Set(dbSvcs.map((s) => s.id)));
        setServices(mergeMarketplaceCatalog(dbSvcs));
        setUsingFallbackCatalog(dbSvcs.length === 0);
      },
      (err) => {
        console.warn('Services snapshot fallback:', err);
      },
    );
    return () => unsubServices();
  }, [loadCatalog, mergeMarketplaceCatalog]);

  const loadUserWorkspace = useCallback(async (currentUser: User, adminFlag: boolean) => {
    const [{ profile: userProf, privateInfo: priv }, addrs, fBookings, pSvcs, pBookings, notifs] =
      await Promise.all([
        fetchUserProfile(currentUser.uid),
        fetchUserAddresses(currentUser.uid).catch(() => [] as SavedAddress[]),
        fetchFarmerBookings(currentUser.uid),
        fetchProviderServices(currentUser.uid),
        fetchProviderBookings(currentUser.uid),
        fetchNotifications(currentUser.uid),
      ]);

    let finalFarmerBookings = fBookings;
    let finalProviderBookings = pBookings;
    let finalNotifications = notifs;

    let shouldResetBookings = false;
    try {
      shouldResetBookings = window.localStorage.getItem(BOOKINGS_RESET_KEY) !== 'done';
    } catch {
      shouldResetBookings = false;
    }

    if (shouldResetBookings) {
      clearAllLocalBookingsData();
      if (fBookings.length > 0 || pBookings.length > 0 || notifs.length > 0) {
        try {
          await clearAllUserBookings({
            bookings: [...fBookings, ...pBookings],
            notifications: notifs,
          });
          finalFarmerBookings = [];
          finalProviderBookings = [];
          finalNotifications = [];
        } catch (err) {
          console.error('One-time bookings reset failed:', err);
        }
      }
      try {
        window.localStorage.setItem(BOOKINGS_RESET_KEY, 'done');
      } catch {
        // ignore
      }
    }

    const localDemoBkgs = readFirebaseDemoBookings(currentUser.uid);
    const dbBkgIds = new Set(finalFarmerBookings.map((b) => b.id));
    const mergedFarmerBkgs = [
      ...localDemoBkgs.filter((b) => !dbBkgIds.has(b.id)),
      ...finalFarmerBookings,
    ];

    setProfile(userProf);
    setPrivateInfo(priv);
    setSavedAddresses(addrs);
    const roleAddrs = userProf ? addrs.filter((a) => a.roleType === userProf.role) : addrs;
    const defaultAddr = roleAddrs.find((a) => a.isDefault) || roleAddrs[0] || null;
    setActiveAddressId(defaultAddr?.id ?? null);
    setFarmerBookings(mergedFarmerBkgs);
    setProviderServices(pSvcs);
    setProviderBookings(finalProviderBookings);
    setNotifications(finalNotifications);

    if (userProf) {
      const matchedHub = LOCATION_HUBS.find(
        (h) => h.district === (defaultAddr?.district || userProf.district),
      );
      if (matchedHub) setSelectedHub(matchedHub);
      if (userProf.preferredLanguage) {
        setLanguage(userProf.preferredLanguage);
        try {
          window.localStorage.setItem('agriconnect_lang', userProf.preferredLanguage);
        } catch {
          // ignore
        }
      }
    }

    if (adminFlag) {
      const [uList, cList, sList, bList, rList] = await Promise.all([
        fetchAllUsersAdmin(),
        fetchCategories(true),
        fetchAllServicesAdmin(),
        fetchAllBookingsAdmin(),
        fetchAllReportsAdmin(),
      ]);
      setAdminUsers(uList);
      setAdminCategories(cList.length > 0 ? cList : DEFAULT_CATEGORIES);
      setAdminServices(sList);
      setAdminBookings(bList);
      setAdminReports(rList);
    }

    return { profile: userProf, privateInfo: priv };
  }, []);

  // Real-time bookings & notifications listeners for authenticated Firebase users (Module 10)
  useEffect(() => {
    if (!authReady || !user?.uid) return;

    const unsubFarmer = subscribeToFarmerBookings(user.uid, (dbBkgs) => {
      const localDemo = readFirebaseDemoBookings(user.uid);
      const dbIds = new Set(dbBkgs.map((b) => b.id));
      setFarmerBookings([...localDemo.filter((b) => !dbIds.has(b.id)), ...dbBkgs]);
    });
    const unsubProvider = subscribeToProviderBookings(user.uid, setProviderBookings);
    const unsubNotifs = subscribeToNotifications(user.uid, setNotifications);

    return () => {
      unsubFarmer();
      unsubProvider();
      unsubNotifs();
    };
  }, [authReady, user?.uid]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        const storedPhone = getStoredActivePhone();
        const storedVerified = getStoredOtpVerified();
        try {
          if (window.localStorage.getItem(BOOKINGS_RESET_KEY) !== 'done') {
            clearAllLocalBookingsData();
            window.localStorage.setItem(BOOKINGS_RESET_KEY, 'done');
          }
        } catch {
          // ignore
        }
        const rawWs = storedVerified && storedPhone ? readLocalPhoneWorkspace(storedPhone) : null;
        const existingWs = rawWs ? ensureDemoProviderFullCatalog(rawWs, language) : null;
        if (existingWs) {
          applyLocalWorkspace(existingWs);
          setOtpVerified(true);
          setActiveView(existingWs.profile.role === 'provider' ? 'provider' : 'marketplace');
        } else {
          setProfile(null);
          setPrivateInfo(null);
          setSavedAddresses([]);
          setActiveAddressId(null);
          setFarmerBookings([]);
          setProviderServices([]);
          setProviderBookings([]);
          setNotifications([]);
        }
        setAuthReady(true);
        return;
      }

      try {
        // Firebase authenticated user — load workspace cleanly on first attempt
        const adminFlag = await checkIsAdmin(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified,
        );
        setIsAdmin(adminFlag);

        const { profile: userProf, privateInfo: userPriv } = await loadUserWorkspace(
          nextUser,
          adminFlag,
        );

        const pendingSel = getStoredPendingLoginRole();
        try {
          window.sessionStorage.removeItem('agriconnect_pending_login_role');
        } catch {
          // ignore
        }

        if (userProf) {
          // Authenticated with profile -> unlock immediately on first attempt & persist session
          setOtpVerified(true);
          persistPhoneSession(userPriv?.phone || '', true);

          const allowed = getAllowedRolesForProfile(userProf);
          let targetRole: UserRole = userProf.role;
          if (pendingSel === 'farmer' || pendingSel === 'provider') {
            if (allowed.includes(pendingSel)) {
              targetRole = pendingSel;
            } else {
              const langForMsg = userProf.preferredLanguage || getStoredLanguage();
              setActionBanner(EXTRA_TRANSLATIONS[langForMsg].roleUnauthorizedMsg);
            }
          }

          if (targetRole !== userProf.role) {
            const updatedProfile: UserProfile = { ...userProf, role: targetRole };
            setProfile(updatedProfile);
            void saveUserProfile({
              uid: nextUser.uid,
              existingProfile: userProf,
              displayName: userProf.displayName,
              photoUrl: userProf.photoUrl,
              role: targetRole,
              allowedRoles: allowed,
              farmerDisplayName: userProf.farmerDisplayName,
              farmerLocation: userProf.farmerLocation,
              farmerDistrict: userProf.farmerDistrict,
              providerDisplayName: userProf.providerDisplayName,
              providerPhotoUrl: userProf.providerPhotoUrl,
              providerLocation: userProf.providerLocation,
              providerDistrict: userProf.providerDistrict,
              location: userProf.location,
              district: userProf.district,
              preferredLanguage: userProf.preferredLanguage,
              businessName: userProf.businessName,
              verificationStatus: userProf.verificationStatus,
              serviceRadiusKm: userProf.serviceRadiusKm,
              licenceNumber: userProf.licenceNumber,
              email: userPriv?.email ?? nextUser.email ?? '',
              phone: userPriv?.phone ?? '',
              providerPhone: userPriv?.providerPhone ?? userPriv?.phone ?? '',
              address: userPriv?.address ?? '',
            }).catch((err) => console.error('Failed to sync login role:', err));
          }

          setActiveView(targetRole === 'provider' ? 'provider' : 'marketplace');
        }
      } catch (err) {
        console.error('Auth workspace load failed:', err);
        setActionBanner(
          err instanceof Error ? err.message : 'Unable to load your account workspace. Please try refreshing.',
        );
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadUserWorkspace, applyLocalWorkspace]);

  const handleSignIn = async (selectedSelection: OnboardingRoleSelection = loginSelectedRole) => {
    setLoginSelectedRole(selectedSelection === 'provider' ? 'provider' : 'farmer');
    try {
      window.sessionStorage.setItem('agriconnect_pending_login_role', selectedSelection);
      window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
    } catch {
      // ignore
    }
    await signInWithGoogle();
    setOtpVerified(true);
  };

  const handlePhoneOtpVerified = async (
    verifiedPhone: string,
    selectedSelection: OnboardingRoleSelection,
  ): Promise<'entered' | 'needs_onboarding'> => {
    setLoginSelectedRole(selectedSelection === 'provider' ? 'provider' : 'farmer');
    setActivePhone(verifiedPhone);
    try {
      window.sessionStorage.setItem('agriconnect_active_phone', verifiedPhone);
      window.sessionStorage.setItem('agriconnect_pending_login_role', selectedSelection);
    } catch {
      // ignore
    }

    if (user && profile) {
      const allowed = getAllowedRolesForProfile(profile);
      let targetRole = profile.role;
      if (selectedSelection === 'farmer' || selectedSelection === 'provider') {
        if (allowed.includes(selectedSelection)) {
          targetRole = selectedSelection;
        } else {
          setActionBanner(xt.roleUnauthorizedMsg);
        }
      }

      persistPhoneSession(verifiedPhone, true);
      setOtpVerified(true);
      try {
        window.sessionStorage.removeItem('agriconnect_pending_login_role');
      } catch {
        // ignore
      }

      const needsPhoneSync = !privateInfo?.phone || privateInfo.phone === 'Not provided';
      const needsRoleSync = profile.role !== targetRole;
      if (needsRoleSync) {
        setProfile({ ...profile, role: targetRole });
      }
      if (needsPhoneSync || needsRoleSync) {
        await saveUserProfile({
          uid: user.uid,
          existingProfile: profile,
          displayName: profile.displayName,
          photoUrl: profile.photoUrl,
          role: targetRole,
          allowedRoles: allowed,
          farmerDisplayName: profile.farmerDisplayName,
          farmerLocation: profile.farmerLocation,
          farmerDistrict: profile.farmerDistrict,
          providerDisplayName: profile.providerDisplayName,
          providerPhotoUrl: profile.providerPhotoUrl,
          providerLocation: profile.providerLocation,
          providerDistrict: profile.providerDistrict,
          location: profile.location,
          district: profile.district,
          preferredLanguage: profile.preferredLanguage,
          businessName: profile.businessName,
          verificationStatus: profile.verificationStatus,
          serviceRadiusKm: profile.serviceRadiusKm,
          licenceNumber: profile.licenceNumber,
          email: privateInfo?.email ?? user.email ?? '',
          phone: needsPhoneSync ? verifiedPhone : (privateInfo?.phone ?? verifiedPhone),
          providerPhone: privateInfo?.providerPhone ?? privateInfo?.phone ?? verifiedPhone,
          address: privateInfo?.address ?? '',
        });
      }
      setActiveView(targetRole === 'provider' ? 'provider' : 'marketplace');
      return 'entered';
    }

    if (!user) {
      try {
        if (window.localStorage.getItem(BOOKINGS_RESET_KEY) !== 'done') {
          clearAllLocalBookingsData();
          window.localStorage.setItem(BOOKINGS_RESET_KEY, 'done');
        }
      } catch {
        // ignore
      }

      const digits = normalizePhoneDigits(verifiedPhone);
      const rawExistingWs = readLocalPhoneWorkspace(verifiedPhone);
      const existingWs = rawExistingWs ? ensureDemoProviderFullCatalog(rawExistingWs, language) : null;
      const demoSeedWs =
        !existingWs && digits === DEMO_FARMER_DIGITS
          ? buildDemoFarmerWorkspace(language)
          : !existingWs && digits === DEMO_PROVIDER_DIGITS
            ? buildDemoProviderWorkspace(language)
            : null;
      const resolvedWs = existingWs ?? demoSeedWs;

      if (resolvedWs) {
        if (!existingWs && demoSeedWs) {
          writeLocalPhoneWorkspace(verifiedPhone, demoSeedWs);
        }
        const allowed = getAllowedRolesForProfile(resolvedWs.profile);
        let targetRole = resolvedWs.profile.role;
        if (selectedSelection === 'farmer' || selectedSelection === 'provider') {
          if (allowed.includes(selectedSelection)) {
            targetRole = selectedSelection;
          } else {
            setActionBanner(xt.roleUnauthorizedMsg);
          }
        }

        const syncedWs: LocalPhoneWorkspace =
          resolvedWs.profile.role !== targetRole
            ? {
                ...resolvedWs,
                profile: { ...resolvedWs.profile, role: targetRole },
              }
            : resolvedWs;
        if (syncedWs !== resolvedWs) {
          writeLocalPhoneWorkspace(verifiedPhone, syncedWs);
        }
        applyLocalWorkspace(syncedWs);
        persistPhoneSession(verifiedPhone, true);
        setOtpVerified(true);
        try {
          window.sessionStorage.removeItem('agriconnect_pending_login_role');
        } catch {
          // ignore
        }
        setActiveView(targetRole === 'provider' ? 'provider' : 'marketplace');
        return 'entered';
      }
    }

    return 'needs_onboarding';
  };

  const handleDemoQuickLogin = async (targetRole: 'farmer' | 'provider') => {
    const demoPhone = targetRole === 'provider' ? DEMO_PROVIDER_PHONE : DEMO_FARMER_PHONE;
    const rawExistingWs = readLocalPhoneWorkspace(demoPhone);
    const existingWs = rawExistingWs ? ensureDemoProviderFullCatalog(rawExistingWs, language) : null;
    const hasMeaningfulData =
      existingWs &&
      (targetRole === 'provider'
        ? existingWs.services.length > 0 || existingWs.bookings.length > 0
        : existingWs.bookings.length > 0 || (existingWs.addresses?.length ?? 0) > 0);

    const freshWs: LocalPhoneWorkspace =
      targetRole === 'provider'
        ? buildDemoProviderWorkspace(language)
        : buildDemoFarmerWorkspace(language);

    const chosenWs: LocalPhoneWorkspace = hasMeaningfulData && existingWs
      ? {
          ...existingWs,
          profile: { ...existingWs.profile, role: targetRole, preferredLanguage: language },
        }
      : freshWs;

    if (user) {
      await logOut();
    }
    writeLocalPhoneWorkspace(demoPhone, chosenWs);
    setLoginSelectedRole(targetRole);
    setActivePhone(demoPhone);
    persistPhoneSession(demoPhone, true);
    applyLocalWorkspace(chosenWs);
    setOtpVerified(true);
    setActiveView(targetRole === 'provider' ? 'provider' : 'marketplace');
    setActionBanner(xt.demoLoadedBanner);
  };

  const handleSignOut = async () => {
    setOtpVerified(false);
    setActivePhone('');
    persistPhoneSession('', false);
    if (user) {
      await logOut();
    } else {
      setProfile(null);
      setPrivateInfo(null);
      setSavedAddresses([]);
      setActiveAddressId(null);
      setFarmerBookings([]);
      setProviderServices([]);
      setProviderBookings([]);
      setNotifications([]);
    }
    setShowProfileModal(false);
    setShowAddressBookModal(false);
    setActiveView('marketplace');
  };

  const handleNavigate = (view: AppView) => {
    if (!profile) {
      setShowProfileModal(true);
      return;
    }
    if (view === 'admin' && !isAdmin) return;

    if (profile.role === 'provider' && view !== 'provider' && view !== 'admin') {
      setActionBanner(xt.roleUnauthorizedMsg);
      return;
    }
    if (profile.role === 'farmer' && view === 'provider') {
      setActionBanner(xt.roleUnauthorizedMsg);
      return;
    }

    setActiveView(view);
  };

  const syncProfileWithAddress = useCallback(
    async (addr: SavedAddress, baseProfile: UserProfile, basePrivate: UserPrivateInfo | null) => {
      const shortLoc = formatShortAddress(addr).slice(0, BLUEPRINT_LIMITS.LOCATION_MAX);
      const formattedAddr = formatSavedAddress(addr);
      const isProviderAddr = addr.roleType === 'provider';

      const nextProfile: UserProfile = {
        ...baseProfile,
        location: shortLoc,
        district: addr.district,
        ...(isProviderAddr
          ? { providerLocation: shortLoc, providerDistrict: addr.district }
          : { farmerLocation: shortLoc, farmerDistrict: addr.district }),
      };
      setProfile(nextProfile);
      setPrivateInfo((prev) =>
        prev ? { ...prev, address: formattedAddr } : prev,
      );

      const hubMatch = LOCATION_HUBS.find((h) => h.district === addr.district);
      if (hubMatch) setSelectedHub(hubMatch);

      if (user) {
        await saveUserProfile({
          uid: user.uid,
          existingProfile: baseProfile,
          displayName: nextProfile.displayName,
          photoUrl: nextProfile.photoUrl,
          role: nextProfile.role,
          allowedRoles: getAllowedRolesForProfile(nextProfile),
          farmerDisplayName: nextProfile.farmerDisplayName,
          farmerLocation: nextProfile.farmerLocation,
          farmerDistrict: nextProfile.farmerDistrict,
          providerDisplayName: nextProfile.providerDisplayName,
          providerPhotoUrl: nextProfile.providerPhotoUrl,
          providerLocation: nextProfile.providerLocation,
          providerDistrict: nextProfile.providerDistrict,
          location: nextProfile.location,
          district: nextProfile.district,
          preferredLanguage: nextProfile.preferredLanguage,
          businessName: nextProfile.businessName,
          verificationStatus: nextProfile.verificationStatus,
          serviceRadiusKm: nextProfile.serviceRadiusKm,
          licenceNumber: nextProfile.licenceNumber,
          email: basePrivate?.email ?? user.email ?? '',
          phone: basePrivate?.phone ?? '',
          providerPhone: basePrivate?.providerPhone ?? basePrivate?.phone ?? '',
          address: formattedAddr,
        });
      }
    },
    [user],
  );

  const handleSaveAddress = async (input: AddressDraftInput): Promise<SavedAddress> => {
    if (!profile) {
      throw new Error('Please complete login before saving an address.');
    }
    const nowIso = new Date().toISOString();

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      const currentAddrs = existingWs?.addresses ?? savedAddresses;
      const addrId = input.id || makeId('addr');
      const existingMatch = currentAddrs.find((a) => a.id === addrId);
      const savedItem: SavedAddress = {
        id: addrId,
        uid: profile.uid,
        roleType: input.roleType,
        label: input.label,
        surveyOrHouseNo: input.surveyOrHouseNo,
        village: input.village,
        taluk: input.taluk,
        district: input.district,
        pincode: input.pincode,
        landmark: input.landmark,
        landAreaNote: input.landAreaNote,
        lat: input.lat,
        lng: input.lng,
        isDefault: input.isDefault,
        createdAt: existingMatch?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      const updatedList = currentAddrs
        .filter((a) => a.id !== addrId)
        .map((a) =>
          input.isDefault && a.roleType === input.roleType ? { ...a, isDefault: false } : a,
        );
      const nextAddresses = [savedItem, ...updatedList];
      setSavedAddresses(nextAddresses);
      setActiveAddressId(savedItem.id);

      if (existingWs) {
        const shortLoc = formatShortAddress(savedItem).slice(0, BLUEPRINT_LIMITS.LOCATION_MAX);
        const formattedAddr = formatSavedAddress(savedItem);
        const updatedProf: UserProfile = {
          ...existingWs.profile,
          location: shortLoc,
          district: savedItem.district,
          ...(savedItem.roleType === 'provider'
            ? { providerLocation: shortLoc, providerDistrict: savedItem.district }
            : { farmerLocation: shortLoc, farmerDistrict: savedItem.district }),
        };
        const updatedPriv: UserPrivateInfo = {
          ...existingWs.privateInfo,
          address: formattedAddr,
          updatedAt: nowIso,
        };
        const nextWs: LocalPhoneWorkspace = {
          ...existingWs,
          profile: updatedProf,
          privateInfo: updatedPriv,
          addresses: nextAddresses,
          activeAddressId: savedItem.id,
        };
        writeLocalPhoneWorkspace(wsPhone, nextWs);
        applyLocalWorkspace(nextWs);
      }
      return savedItem;
    }

    const existingObj = input.id ? savedAddresses.find((a) => a.id === input.id) ?? null : null;
    const savedId = await saveUserAddress({
      uid: user.uid,
      existing: existingObj,
      existingAddresses: savedAddresses,
      roleType: input.roleType,
      label: input.label,
      surveyOrHouseNo: input.surveyOrHouseNo,
      village: input.village,
      taluk: input.taluk,
      district: input.district,
      pincode: input.pincode,
      landmark: input.landmark,
      landAreaNote: input.landAreaNote,
      lat: input.lat,
      lng: input.lng,
      isDefault: input.isDefault,
    });
    const refreshed = await fetchUserAddresses(user.uid);
    setSavedAddresses(refreshed);
    const savedItem =
      refreshed.find((a) => a.id === savedId) ?? {
        id: savedId,
        uid: user.uid,
        ...input,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    setActiveAddressId(savedItem.id);
    if (savedItem.isDefault) {
      await syncProfileWithAddress(savedItem, profile, privateInfo);
    }
    return savedItem;
  };

  const handleSelectAddress = async (addr: SavedAddress) => {
    setActiveAddressId(addr.id);
    const matchedHub = LOCATION_HUBS.find((h) => h.district === addr.district);
    if (matchedHub) setSelectedHub(matchedHub);

    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (existingWs) {
        const nextAddrs = (existingWs.addresses ?? savedAddresses).map((a) =>
          a.roleType === addr.roleType ? { ...a, isDefault: a.id === addr.id } : a,
        );
        const shortLoc = formatShortAddress(addr).slice(0, BLUEPRINT_LIMITS.LOCATION_MAX);
        const formattedAddr = formatSavedAddress(addr);
        const updatedProf: UserProfile = {
          ...existingWs.profile,
          location: shortLoc,
          district: addr.district,
          ...(addr.roleType === 'provider'
            ? { providerLocation: shortLoc, providerDistrict: addr.district }
            : { farmerLocation: shortLoc, farmerDistrict: addr.district }),
        };
        const updatedPriv: UserPrivateInfo = {
          ...existingWs.privateInfo,
          address: formattedAddr,
          updatedAt: new Date().toISOString(),
        };
        const nextWs: LocalPhoneWorkspace = {
          ...existingWs,
          profile: updatedProf,
          privateInfo: updatedPriv,
          addresses: nextAddrs,
          activeAddressId: addr.id,
        };
        writeLocalPhoneWorkspace(wsPhone, nextWs);
        applyLocalWorkspace(nextWs);
      }
      return;
    }

    await setDefaultUserAddress({
      uid: user.uid,
      addressId: addr.id,
      roleType: addr.roleType,
      existingAddresses: savedAddresses,
    });
    const refreshed = await fetchUserAddresses(user.uid);
    setSavedAddresses(refreshed);
    await syncProfileWithAddress(addr, profile, privateInfo);
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      const nextAddrs = savedAddresses.filter((a) => a.id !== addressId);
      setSavedAddresses(nextAddrs);
      const remainingRoleAddrs = nextAddrs.filter((a) => a.roleType === profile.role);
      const fallbackId = remainingRoleAddrs[0]?.id ?? null;
      if (activeAddressId === addressId) {
        setActiveAddressId(fallbackId);
      }
      if (existingWs) {
        writeLocalPhoneWorkspace(wsPhone, {
          ...existingWs,
          addresses: nextAddrs,
          activeAddressId:
            existingWs.activeAddressId === addressId ? fallbackId ?? undefined : existingWs.activeAddressId,
        });
      }
      return;
    }

    await deleteUserAddress(user.uid, addressId);
    const refreshed = await fetchUserAddresses(user.uid);
    setSavedAddresses(refreshed);
    if (activeAddressId === addressId) {
      const roleRem = refreshed.filter((a) => a.roleType === profile.role);
      const fallback = roleRem.find((a) => a.isDefault) || roleRem[0] || null;
      setActiveAddressId(fallback?.id ?? null);
    }
  };

  const handleSaveProfile = async (data: {
    displayName: string;
    role: UserRole;
    allowedRoles?: UserRole[];
    farmerDisplayName: string;
    providerDisplayName: string;
    location: string;
    district: string;
    preferredLanguage: PreferredLanguage;
    businessName: string;
    verificationStatus: VerificationStatus;
    serviceRadiusKm: number;
    licenceNumber: string;
    phone: string;
    providerPhone: string;
    address: string;
    initialAddress?: AddressDraftInput;
  }) => {
    const isInitialOnboarding = !profile;
    const resolvedAllowed: UserRole[] =
      profile?.allowedRoles && profile.allowedRoles.length > 0
        ? getAllowedRolesForProfile(profile)
        : data.allowedRoles && data.allowedRoles.length > 0
          ? data.allowedRoles
          : [data.role];
    const safeRole: UserRole = resolvedAllowed.includes(data.role) ? data.role : resolvedAllowed[0];

    if (!user) {
      const targetPhone = data.phone || activePhone || '9999999999';
      const digits = normalizePhoneDigits(targetPhone) || 'user';
      const localUid = profile?.uid || `phone_${digits}`;
      const nowIso = new Date().toISOString();
      const nextProfile: UserProfile = {
        uid: localUid,
        displayName: data.displayName || data.farmerDisplayName || data.providerDisplayName || 'AgriConnect User',
        photoUrl: '',
        role: safeRole,
        allowedRoles: resolvedAllowed,
        farmerDisplayName: data.farmerDisplayName,
        farmerLocation: data.location,
        farmerDistrict: data.district,
        providerDisplayName: data.providerDisplayName,
        providerPhotoUrl: '',
        providerLocation: data.location,
        providerDistrict: data.district,
        location: data.location,
        district: data.district,
        preferredLanguage: data.preferredLanguage,
        businessName: data.businessName,
        verificationStatus: data.verificationStatus,
        serviceRadiusKm: data.serviceRadiusKm,
        licenceNumber: data.licenceNumber,
        createdAt: profile?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      const nextPrivate: UserPrivateInfo = {
        uid: localUid,
        email: '',
        phone: targetPhone,
        providerPhone: data.providerPhone || targetPhone,
        address: data.address,
        updatedAt: nowIso,
      };
      const existingWs = readLocalPhoneWorkspace(targetPhone);
      const initialSavedAddresses: SavedAddress[] = data.initialAddress
        ? [
            {
              id: makeId('addr'),
              uid: localUid,
              ...data.initialAddress,
              isDefault: true,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
          ]
        : existingWs?.addresses ?? savedAddresses;

      const nextWs: LocalPhoneWorkspace = {
        profile: nextProfile,
        privateInfo: nextPrivate,
        addresses: initialSavedAddresses,
        activeAddressId: initialSavedAddresses[0]?.id ?? existingWs?.activeAddressId,
        services: existingWs?.services ?? providerServices,
        bookings: existingWs?.bookings ?? farmerBookings,
        reviews: existingWs?.reviews ?? [],
        notifications: existingWs?.notifications ?? notifications,
      };
      writeLocalPhoneWorkspace(targetPhone, nextWs);
      applyLocalWorkspace(nextWs);
      setActivePhone(targetPhone);
      setOtpVerified(true);
      persistPhoneSession(targetPhone, true);
      try {
        window.localStorage.setItem('agriconnect_lang', data.preferredLanguage);
      } catch {
        // ignore
      }
      setActiveView(safeRole === 'provider' ? 'provider' : 'marketplace');
      if (!isInitialOnboarding) {
        setActionBanner('Profile saved.');
      }
      return;
    }

    await saveUserProfile({
      uid: user.uid,
      existingProfile: profile,
      displayName: data.displayName,
      photoUrl: user.photoURL ?? '',
      role: safeRole,
      allowedRoles: resolvedAllowed,
      farmerDisplayName: data.farmerDisplayName,
      farmerLocation: data.location,
      farmerDistrict: data.district,
      providerDisplayName: data.providerDisplayName,
      providerPhotoUrl: user.photoURL ?? '',
      providerLocation: data.location,
      providerDistrict: data.district,
      location: data.location,
      district: data.district,
      preferredLanguage: data.preferredLanguage,
      businessName: data.businessName,
      verificationStatus: data.verificationStatus,
      serviceRadiusKm: data.serviceRadiusKm,
      licenceNumber: data.licenceNumber,
      email: user.email ?? '',
      phone: data.phone,
      providerPhone: data.providerPhone || data.phone,
      address: data.address,
    });

    if (data.initialAddress) {
      await saveUserAddress({
        uid: user.uid,
        existingAddresses: [],
        ...data.initialAddress,
        isDefault: true,
      });
    }

    setLanguage(data.preferredLanguage);
    setOtpVerified(true);
    persistPhoneSession(data.phone, true);
    try {
      window.localStorage.setItem('agriconnect_lang', data.preferredLanguage);
    } catch {
      // ignore
    }
    await loadUserWorkspace(user, isAdmin);
    setActiveView((prev) => {
      if (prev === 'admin' && isAdmin && !isInitialOnboarding && profile?.role === safeRole) {
        return 'admin';
      }
      return safeRole === 'provider' ? 'provider' : 'marketplace';
    });
    if (!isInitialOnboarding) {
      setActionBanner('Profile saved.');
    }
  };

  const handleCreateBooking = async (params: {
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
  }) => {
    if (!profile) {
      setShowProfileModal(true);
      return;
    }

    const cleanFarmerName = getFarmerNameForProfile(profile, user?.displayName || 'Farmer');
    const unitPrice = Math.max(0, Number(params.selectedUnitPrice ?? params.service.price) || 0);
    const chosenUnit = params.selectedPriceUnit ?? params.service.priceUnit;
    const resolvedServiceType = params.serviceType ?? getBookingTypeForService(params.service);
    const cleanDetails = sanitizeServiceDetails(params.serviceDetails);
    const permissionGranted = params.locationPermissionGranted === true;
    const hasPermittedCoords =
      permissionGranted &&
      typeof params.farmerLat === 'number' &&
      typeof params.farmerLng === 'number' &&
      Number.isFinite(params.farmerLat) &&
      Number.isFinite(params.farmerLng);

    const detailSnippet = [
      cleanDetails?.tractorType,
      cleanDetails?.machineType,
      cleanDetails?.sprayingType,
      cleanDetails?.irrigationType,
      cleanDetails?.workType,
      cleanDetails?.workerCount ? `${cleanDetails.workerCount} workers` : '',
      cleanDetails?.cropType,
      cleanDetails?.landArea ? `${cleanDetails.landArea} acres` : '',
    ]
      .filter(Boolean)
      .slice(0, 3)
      .join(' · ');

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const rawQty = Number(params.quantity);
      const quantity = Number.isFinite(rawQty)
        ? Math.max(0.5, Math.min(10000, Math.round(rawQty * 10) / 10))
        : 1;
      const totalAmount = Math.round(unitPrice * quantity);
      const demoProviderMeta = DEMO_PROVIDER_CONTACTS[params.service.providerId];
      const isStarterOrDemoProv =
        params.service.providerId.startsWith('demo_provider_') ||
        params.service.providerId === `phone_${DEMO_PROVIDER_DIGITS}`;
      const targetProviderId = isStarterOrDemoProv
        ? `phone_${DEMO_PROVIDER_DIGITS}`
        : params.service.providerId;

      const matchedLocalProvider = !isStarterOrDemoProv
        ? readAllLocalProviderWorkspaces().find(
            (entry) =>
              entry.ws.profile.uid === targetProviderId ||
              entry.phoneDigits === normalizePhoneDigits(targetProviderId.replace('phone_', '')),
          )
        : undefined;

      const resolvedProvPhone =
        demoProviderMeta?.phone ||
        matchedLocalProvider?.ws.privateInfo.providerPhone ||
        matchedLocalProvider?.ws.privateInfo.phone ||
        (isStarterOrDemoProv ? DEMO_PROVIDER_PHONE : '');

      const newBooking: Booking = {
        id: makeId('bkg'),
        serviceId: params.service.id,
        serviceTitle: params.service.title,
        categoryName: params.service.categoryName,
        serviceType: resolvedServiceType,
        ...(cleanDetails ? { serviceDetails: cleanDetails } : {}),
        equipmentDetails:
          params.service.equipmentDetails ||
          [params.service.brand, params.service.horsepower ? `${params.service.horsepower} HP` : '']
            .filter(Boolean)
            .join(' · '),
        farmerId: profile.uid,
        farmerName: cleanFarmerName,
        farmerPhone: privateInfo?.phone || wsPhone,
        locationPermissionGranted: permissionGranted,
        ...(hasPermittedCoords ? { farmerLat: params.farmerLat, farmerLng: params.farmerLng } : {}),
        providerId: targetProviderId,
        providerName: params.service.providerName,
        ...(resolvedProvPhone ? { providerPhone: resolvedProvPhone } : {}),
        scheduledDate: params.scheduledDate,
        scheduledTime: params.scheduledTime,
        serviceLocation: params.serviceLocation,
        quantity,
        priceUnit: chosenUnit,
        unitPrice,
        totalAmount,
        paymentStatus: params.payNowTestMode ? 'paid_test' : 'pending',
        paymentRef: params.payNowTestMode ? 'PAID-ONLINE' : 'PAY-ON-SPOT',
        status: 'pending',
        notes: params.notes.trim(),
        hasReview: false,
        responseDeadlineAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const newNotif: AppNotification = {
        id: makeId('ntf'),
        recipientId: profile.uid,
        senderId: profile.uid,
        bookingId: newBooking.id,
        title: `Booking Submitted: ${params.service.title}`,
        message: `${cleanFarmerName} requested ${params.service.title}${detailSnippet ? ` (${detailSnippet})` : ''} on ${params.scheduledDate} (${params.scheduledTime}).`,
        type: 'booking_request',
        isRead: false,
        createdAt: nowIso,
      };
      const nextWs: LocalPhoneWorkspace = {
        ...existingWs,
        bookings: [newBooking, ...existingWs.bookings],
        notifications: [newNotif, ...existingWs.notifications],
      };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);

      // Route booking & notification ONLY to the exact provider workspace owning the service
      const targetProvPhone = isStarterOrDemoProv
        ? DEMO_PROVIDER_PHONE
        : matchedLocalProvider?.phoneDigits ||
          (targetProviderId.startsWith('phone_') ? targetProviderId.replace('phone_', '') : '');
      if (targetProvPhone && normalizePhoneDigits(targetProvPhone) !== normalizePhoneDigits(wsPhone)) {
        const provWs =
          readLocalPhoneWorkspace(targetProvPhone) ??
          (isStarterOrDemoProv ? buildDemoProviderWorkspace(language) : null);
        if (provWs) {
          const provNotif: AppNotification = {
            ...newNotif,
            id: makeId('ntf'),
            recipientId: provWs.profile.uid,
            title: `New ${params.service.categoryName} Request: ${params.service.title}`,
          };
          writeLocalPhoneWorkspace(targetProvPhone, {
            ...provWs,
            bookings: [newBooking, ...provWs.bookings.filter((b) => b.id !== newBooking.id)],
            notifications: [provNotif, ...provWs.notifications],
          });
        }
      }
      return;
    }

    if (!dbServiceIds.has(params.service.id)) {
      if (isAdmin) {
        await ensureServiceDocInFirestore(params.service);
      } else {
        // Store local preview booking for signed-in Firebase user when starter catalog isn't seeded to Firestore
        const nowIso = new Date().toISOString();
        const rawQty = Number(params.quantity);
        const quantity = Number.isFinite(rawQty)
          ? Math.max(0.5, Math.min(10000, Math.round(rawQty * 10) / 10))
          : 1;
        const totalAmount = Math.round(unitPrice * quantity);
        const demoProviderMeta = DEMO_PROVIDER_CONTACTS[params.service.providerId];
        const newBooking: Booking = {
          id: makeId('bkg'),
          serviceId: params.service.id,
          serviceTitle: params.service.title,
          categoryName: params.service.categoryName,
          serviceType: resolvedServiceType,
          ...(cleanDetails ? { serviceDetails: cleanDetails } : {}),
          equipmentDetails:
            params.service.equipmentDetails ||
            [params.service.brand, params.service.horsepower ? `${params.service.horsepower} HP` : '']
              .filter(Boolean)
              .join(' · '),
          farmerId: user.uid,
          farmerName: cleanFarmerName,
          farmerPhone: privateInfo?.phone || 'Not provided',
          locationPermissionGranted: permissionGranted,
          ...(hasPermittedCoords ? { farmerLat: params.farmerLat, farmerLng: params.farmerLng } : {}),
          providerId: params.service.providerId,
          providerName: params.service.providerName,
          ...(demoProviderMeta?.phone ? { providerPhone: demoProviderMeta.phone } : {}),
          scheduledDate: params.scheduledDate,
          scheduledTime: params.scheduledTime,
          serviceLocation: params.serviceLocation,
          quantity,
          priceUnit: chosenUnit,
          unitPrice,
          totalAmount,
          paymentStatus: params.payNowTestMode ? 'paid_test' : 'pending',
          paymentRef: params.payNowTestMode ? 'PAID-ONLINE' : 'PAY-ON-SPOT',
          status: 'pending',
          notes: params.notes.trim(),
          hasReview: false,
          responseDeadlineAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const existingLocalDemo = readFirebaseDemoBookings(user.uid);
        const updatedLocalDemo = [newBooking, ...existingLocalDemo];
        writeFirebaseDemoBookings(user.uid, updatedLocalDemo);
        setFarmerBookings((prev) => [newBooking, ...prev]);
        return;
      }
    }

    await createBookingWithNotification({
      service: params.service,
      farmerId: user.uid,
      farmerName: cleanFarmerName,
      farmerPhone: privateInfo?.phone || 'Not provided',
      farmerLat: hasPermittedCoords ? params.farmerLat : undefined,
      farmerLng: hasPermittedCoords ? params.farmerLng : undefined,
      locationPermissionGranted: permissionGranted,
      serviceType: resolvedServiceType,
      serviceDetails: cleanDetails,
      scheduledDate: params.scheduledDate,
      scheduledTime: params.scheduledTime,
      serviceLocation: params.serviceLocation,
      quantity: params.quantity,
      selectedPriceUnit: chosenUnit,
      selectedUnitPrice: unitPrice,
      notes: params.notes,
      payNowTestMode: params.payNowTestMode,
    });
  };

  const handleCancelBooking = async (booking: Booking) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const applyCancelToList = (list: Booking[]) =>
        list.map((b) =>
          b.id === booking.id
            ? {
                ...b,
                status: 'cancelled' as BookingStatus,
                paymentStatus: b.paymentStatus === 'paid_test' ? ('refunded' as const) : b.paymentStatus,
                updatedAt: nowIso,
              }
            : b,
        );
      const cancelNotif: AppNotification = {
        id: makeId('ntf'),
        recipientId: profile.uid,
        senderId: profile.uid,
        bookingId: booking.id,
        title: `Booking Cancelled: ${booking.serviceTitle}`,
        message: `Cancelled booking ${booking.id} scheduled for ${booking.scheduledDate}.`,
        type: 'booking_cancelled',
        isRead: false,
        createdAt: nowIso,
      };
      const nextWs = {
        ...existingWs,
        bookings: applyCancelToList(existingWs.bookings),
        notifications: [cancelNotif, ...existingWs.notifications],
      };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);

      const matchedProv = readAllLocalProviderWorkspaces().find(
        (entry) =>
          entry.ws.profile.uid === booking.providerId ||
          (booking.providerId.startsWith('phone_') &&
            entry.phoneDigits === normalizePhoneDigits(booking.providerId.replace('phone_', ''))),
      );
      const provDigits =
        matchedProv?.phoneDigits ||
        (booking.providerId.startsWith('phone_') ? booking.providerId.replace('phone_', '') : '');
      if (provDigits && normalizePhoneDigits(provDigits) !== normalizePhoneDigits(wsPhone)) {
        const provWs = readLocalPhoneWorkspace(provDigits);
        if (provWs) {
          writeLocalPhoneWorkspace(provDigits, {
            ...provWs,
            bookings: applyCancelToList(provWs.bookings),
            notifications: [
              { ...cancelNotif, id: makeId('ntf'), recipientId: provWs.profile.uid },
              ...provWs.notifications,
            ],
          });
        }
      }
      return;
    }

    const fbDemoBkgs = readFirebaseDemoBookings(user.uid);
    if (fbDemoBkgs.some((b) => b.id === booking.id)) {
      const nowIso = new Date().toISOString();
      const updated = fbDemoBkgs.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              status: 'cancelled' as BookingStatus,
              paymentStatus: b.paymentStatus === 'paid_test' ? ('refunded' as const) : b.paymentStatus,
              updatedAt: nowIso,
            }
          : b,
      );
      writeFirebaseDemoBookings(user.uid, updated);
      setFarmerBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? updated.find((u) => u.id === b.id) || b : b)),
      );
      return;
    }

    await updateBookingStatusWithNotification({
      booking,
      actorUid: user.uid,
      actorRole: 'farmer',
      nextStatus: 'cancelled',
    });
  };

  const handleSubmitReview = async (booking: Booking, rating: number, comment: string) => {
    if (!profile) return;
    const cleanFarmerName = getFarmerNameForProfile(profile, user?.displayName || 'Farmer');
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const newReview: Review = {
        id: booking.id,
        bookingId: booking.id,
        serviceId: booking.serviceId,
        providerId: booking.providerId,
        farmerId: profile.uid,
        farmerName: cleanFarmerName,
        rating: Math.max(1, Math.min(5, Math.round(rating))),
        comment: comment.trim(),
        createdAt: nowIso,
      };
      const nextBookings = existingWs.bookings.map((b) =>
        b.id === booking.id ? { ...b, hasReview: true, updatedAt: nowIso } : b,
      );
      const nextWs = {
        ...existingWs,
        bookings: nextBookings,
        reviews: [newReview, ...existingWs.reviews.filter((r) => r.id !== newReview.id)],
      };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }

    const fbDemoBkgs = readFirebaseDemoBookings(user.uid);
    if (fbDemoBkgs.some((b) => b.id === booking.id)) {
      const nowIso = new Date().toISOString();
      const updated = fbDemoBkgs.map((b) =>
        b.id === booking.id ? { ...b, hasReview: true, updatedAt: nowIso } : b,
      );
      writeFirebaseDemoBookings(user.uid, updated);
      setFarmerBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? { ...b, hasReview: true, updatedAt: nowIso } : b)),
      );
      setReviews((prev) => [
        {
          id: booking.id,
          bookingId: booking.id,
          serviceId: booking.serviceId,
          providerId: booking.providerId,
          farmerId: user.uid,
          farmerName: cleanFarmerName,
          rating: Math.max(1, Math.min(5, Math.round(rating))),
          comment: comment.trim(),
          createdAt: nowIso,
        },
        ...prev.filter((r) => r.id !== booking.id),
      ]);
      return;
    }

    await submitReviewAtomic({
      booking,
      farmerName: cleanFarmerName,
      rating,
      comment,
    });
    await loadCatalog();
  };

  const handleSaveService = async (params: {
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
  }) => {
    if (!profile) return;
    // STRICTLY use Provider Name / Business Name, NEVER Farmer's name (Module 2)
    const resolvedProviderName = getProviderNameForProfile(profile, 'Service Provider');

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const savedSvc: ServiceListing = {
        id: params.existing?.id ?? makeId('svc'),
        providerId: profile.uid,
        providerName: resolvedProviderName,
        providerVerified: false,
        listingType: params.listingType,
        categoryId: params.categoryId,
        categoryName: params.categoryName,
        subcategory: params.subcategory,
        title: params.title,
        brand: params.brand,
        horsepower: params.horsepower,
        tractorCategory: params.tractorCategory,
        description: params.description,
        price: params.price,
        priceUnit: params.priceUnit,
        pricePerHour: params.pricePerHour,
        pricePerAcre: params.pricePerAcre,
        pricePerDay: params.pricePerDay,
        additionalCharges: params.additionalCharges,
        location: params.location,
        district: params.district,
        lat: params.lat,
        lng: params.lng,
        coverageRadiusKm: params.coverageRadiusKm,
        equipmentDetails: params.equipmentDetails,
        licenceInfo: params.licenceInfo,
        imageKey: params.imageKey,
        photoUrls: params.photoUrls,
        isAvailable: params.isAvailable,
        isDisabled: params.isDisabled,
        isActive: true,
        createdAt: params.existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      const nextServices = params.existing
        ? existingWs.services.map((s) => (s.id === savedSvc.id ? savedSvc : s))
        : [savedSvc, ...existingWs.services];
      const nextWs = { ...existingWs, services: nextServices };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }

    await createOrUpdateService({
      existing: params.existing,
      providerId: user.uid,
      providerName: resolvedProviderName,
      providerVerified: profile.verificationStatus === 'verified',
      listingType: params.listingType,
      categoryId: params.categoryId,
      categoryName: params.categoryName,
      subcategory: params.subcategory,
      title: params.title,
      brand: params.brand,
      horsepower: params.horsepower,
      tractorCategory: params.tractorCategory,
      description: params.description,
      price: params.price,
      priceUnit: params.priceUnit,
      pricePerHour: params.pricePerHour,
      pricePerAcre: params.pricePerAcre,
      pricePerDay: params.pricePerDay,
      additionalCharges: params.additionalCharges,
      location: params.location,
      district: params.district,
      lat: params.lat,
      lng: params.lng,
      coverageRadiusKm: params.coverageRadiusKm,
      equipmentDetails: params.equipmentDetails,
      licenceInfo: params.licenceInfo,
      imageKey: params.imageKey,
      photoUrls: params.photoUrls,
      isAvailable: params.isAvailable,
      isDisabled: params.isDisabled,
    });
    const refreshedSvcs = await fetchProviderServices(user.uid);
    setProviderServices(refreshedSvcs);
  };

  const handleToggleAvailability = async (svc: ServiceListing) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nextServices = existingWs.services.map((s) =>
        s.id === svc.id ? { ...s, isAvailable: !s.isAvailable, updatedAt: new Date().toISOString() } : s,
      );
      const nextWs = { ...existingWs, services: nextServices };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }
    await toggleServiceAvailability(svc.id, !svc.isAvailable);
    const refreshedSvcs = await fetchProviderServices(user.uid);
    setProviderServices(refreshedSvcs);
  };

  const handleToggleDisabled = async (svc: ServiceListing) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nextServices = existingWs.services.map((s) =>
        s.id === svc.id ? { ...s, isDisabled: !s.isDisabled, updatedAt: new Date().toISOString() } : s,
      );
      const nextWs = { ...existingWs, services: nextServices };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }
    await toggleServiceDisabled(svc.id, !svc.isDisabled);
    const refreshedSvcs = await fetchProviderServices(user.uid);
    setProviderServices(refreshedSvcs);
  };

  const handleDeleteService = async (svc: ServiceListing) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nextServices = existingWs.services.filter((s) => s.id !== svc.id);
      const nextWs = { ...existingWs, services: nextServices };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      setServices((prev) => prev.filter((s) => s.id !== svc.id));
      applyLocalWorkspace(nextWs);
      return;
    }
    await removeService(svc.id);
    const refreshedSvcs = await fetchProviderServices(user.uid);
    setProviderServices(refreshedSvcs);
  };

  const handleProviderBookingStatus = async (
    booking: Booking,
    nextStatus: BookingStatus,
    rejectionReason?: string,
  ) => {
    if (!profile) return;
    const providerPhone = privateInfo?.providerPhone || privateInfo?.phone || '';
    const providerPhotoUrl = profile.providerPhotoUrl || profile.photoUrl || '';

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const patchBooking = (list: Booking[]) =>
        list.map((b) =>
          b.id === booking.id
            ? {
                ...b,
                status: nextStatus,
                ...(nextStatus === 'accepted' ? { providerPhone, providerPhotoUrl } : {}),
                ...(nextStatus === 'rejected' && rejectionReason ? { rejectionReason } : {}),
                paymentStatus:
                  nextStatus === 'rejected' && b.paymentStatus === 'paid_test'
                    ? ('refunded' as const)
                    : b.paymentStatus,
                updatedAt: nowIso,
              }
            : b,
        );
      const statusNotif: AppNotification = {
        id: makeId('ntf'),
        recipientId: profile.uid,
        senderId: profile.uid,
        bookingId: booking.id,
        title: `Booking ${nextStatus}: ${booking.serviceTitle}`,
        message: rejectionReason
          ? `${booking.providerName} declined: ${rejectionReason}`
          : `${booking.providerName} marked ${booking.serviceTitle} as ${nextStatus}.`,
        type:
          nextStatus === 'accepted'
            ? 'booking_accepted'
            : nextStatus === 'rejected'
              ? 'booking_rejected'
              : nextStatus === 'active'
                ? 'booking_active'
                : 'booking_completed',
        isRead: false,
        createdAt: nowIso,
      };
      const nextWs = {
        ...existingWs,
        bookings: patchBooking(existingWs.bookings),
        notifications: [statusNotif, ...existingWs.notifications],
      };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);

      // Bridge status update & notification back to the Farmer's local workspace
      const matchedFarmer = readAllLocalProviderWorkspaces().find(
        (entry) =>
          entry.ws.profile.uid === booking.farmerId ||
          (booking.farmerId.startsWith('phone_') &&
            entry.phoneDigits === normalizePhoneDigits(booking.farmerId.replace('phone_', ''))),
      );
      const farmerDigits =
        matchedFarmer?.phoneDigits ||
        (booking.farmerId.startsWith('phone_') ? booking.farmerId.replace('phone_', '') : '');
      if (farmerDigits && normalizePhoneDigits(farmerDigits) !== normalizePhoneDigits(wsPhone)) {
        const farmerWs = readLocalPhoneWorkspace(farmerDigits);
        if (farmerWs) {
          const farmerHasBkg = farmerWs.bookings.some((b) => b.id === booking.id);
          const nextFarmerBkgs = farmerHasBkg
            ? patchBooking(farmerWs.bookings)
            : [
                ...patchBooking([booking]),
                ...farmerWs.bookings,
              ];
          writeLocalPhoneWorkspace(farmerDigits, {
            ...farmerWs,
            bookings: nextFarmerBkgs,
            notifications: [
              { ...statusNotif, id: makeId('ntf'), recipientId: farmerWs.profile.uid },
              ...farmerWs.notifications,
            ],
          });
        }
      }
      return;
    }

    await updateBookingStatusWithNotification({
      booking,
      actorUid: user.uid,
      actorRole: 'provider',
      nextStatus,
      rejectionReason,
      providerPhone,
      providerPhotoUrl,
    });
  };

  const handleSubmitReport = async (params: {
    targetType: 'service' | 'provider' | 'booking';
    targetId: string;
    reason: string;
  }) => {
    if (!profile) return;
    if (!user) {
      setActionBanner('Report submitted.');
      return;
    }
    await submitReport({
      reporterId: user.uid,
      reporterName: getFarmerNameForProfile(profile, user.displayName || 'Farmer'),
      targetType: params.targetType,
      targetId: params.targetId,
      reason: params.reason,
    });
    if (isAdmin) {
      await loadUserWorkspace(user, true);
    }
    setActionBanner('Report submitted to administrators.');
  };

  const handleSeedCatalog = async () => {
    if (!user || !isAdmin) return;
    await adminSeedCatalog(user.uid);
    await Promise.all([loadCatalog(), loadUserWorkspace(user, true)]);
    setActionBanner('14 categories and regional tractor/service listings published to Firestore.');
  };

  const handleVerifyProvider = async (targetUser: UserProfile, status: VerificationStatus) => {
    if (!user || !isAdmin) return;
    await adminUpdateProviderVerification({
      adminUid: user.uid,
      user: targetUser,
      nextStatus: status,
    });
    await Promise.all([loadCatalog(), loadUserWorkspace(user, true)]);
  };

  const handleToggleServiceActive = async (serviceId: string, nextActive: boolean) => {
    if (!user || !isAdmin) return;
    await adminToggleServiceActive(serviceId, nextActive);
    await Promise.all([loadCatalog(), loadUserWorkspace(user, true)]);
  };

  const handleSaveCategory = async (cat: {
    id?: string;
    name: string;
    slug: string;
    description: string;
    iconKey: string;
    isActive: boolean;
    sortOrder: number;
    isNew: boolean;
  }) => {
    if (!user || !isAdmin) return;
    await adminSaveCategory(cat);
    await Promise.all([loadCatalog(), loadUserWorkspace(user, true)]);
  };

  const handleResolveReport = async (reportId: string, status: ReportStatus, adminNote: string) => {
    if (!user || !isAdmin) return;
    await adminResolveReport(reportId, status, adminNote);
    await loadUserWorkspace(user, true);
  };

  const handleAdminBookingStatus = async (booking: Booking, nextStatus: BookingStatus) => {
    if (!user || !isAdmin) return;
    await updateBookingStatusWithNotification({
      booking,
      actorUid: user.uid,
      actorRole: 'admin',
      nextStatus,
    });
    await loadUserWorkspace(user, true);
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (user) {
      await markNotificationRead(id);
    } else if (activePhone) {
      const existingWs = readLocalPhoneWorkspace(activePhone);
      if (existingWs) {
        writeLocalPhoneWorkspace(activePhone, {
          ...existingWs,
          notifications: existingWs.notifications.map((n) =>
            n.id === id ? { ...n, isRead: true } : n,
          ),
        });
      }
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleClearBookings = async () => {
    const allBookings = [...farmerBookings, ...providerBookings];
    clearAllLocalBookingsData();
    if (user) {
      await clearAllUserBookings({
        bookings: allBookings,
        notifications,
      });
    }
    setFarmerBookings([]);
    setProviderBookings([]);
    setNotifications([]);
    await loadCatalog();
  };

  const handleLoadDemoData = async () => {
    if (!profile) return;

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      const baseAddresses = existingWs?.addresses ?? savedAddresses;
      const baseServices = existingWs?.services ?? providerServices;
      const baseBookings = existingWs?.bookings ?? farmerBookings;
      const baseNotifications = existingWs?.notifications ?? notifications;
      const baseReviews = existingWs?.reviews ?? [];

      if (profile.role === 'provider') {
        const demoProv = buildDemoProviderDataset({
          uid: profile.uid,
          providerName: getProviderNameForProfile(profile, 'Mahesh Kumar'),
          businessName: profile.businessName || getProviderNameForProfile(profile, 'Kaveri Agro Machinery'),
          providerPhone: privateInfo?.providerPhone || privateInfo?.phone || DEMO_PROVIDER_PHONE,
        });
        const addrIds = new Set(baseAddresses.map((a) => a.id));
        const svcIds = new Set(baseServices.map((s) => s.id));
        const bkgIds = new Set(baseBookings.map((b) => b.id));
        const ntfIds = new Set(baseNotifications.map((n) => n.id));
        const hasDefaultAddr = baseAddresses.some((a) => a.roleType === 'provider' && a.isDefault);

        const mergedAddrs = [
          ...baseAddresses,
          ...demoProv.addresses
            .filter((a) => !addrIds.has(a.id))
            .map((a, idx) => ({ ...a, isDefault: !hasDefaultAddr && idx === 0 })),
        ];
        const mergedSvcs = [
          ...baseServices,
          ...demoProv.services.filter((s) => !svcIds.has(s.id)),
        ];
        const mergedBkgs = [
          ...demoProv.bookings.filter((b) => !bkgIds.has(b.id)),
          ...baseBookings,
        ];
        const mergedNotifs = [
          ...demoProv.notifications.filter((n) => !ntfIds.has(n.id)),
          ...baseNotifications,
        ];
        const nextWs: LocalPhoneWorkspace = {
          profile,
          privateInfo: privateInfo ?? {
            uid: profile.uid,
            email: '',
            phone: wsPhone,
            providerPhone: wsPhone,
            address: formatSavedAddress(mergedAddrs[0]),
            updatedAt: new Date().toISOString(),
          },
          addresses: mergedAddrs,
          activeAddressId: existingWs?.activeAddressId || mergedAddrs.find((a) => a.isDefault)?.id,
          services: mergedSvcs,
          bookings: mergedBkgs,
          reviews: baseReviews,
          notifications: mergedNotifs,
        };
        writeLocalPhoneWorkspace(wsPhone, nextWs);
        applyLocalWorkspace(nextWs);
      } else {
        const demoFarm = buildDemoFarmerDataset({
          uid: profile.uid,
          farmerName: getFarmerNameForProfile(profile, 'Ramesh Gowda'),
          farmerPhone: privateInfo?.phone || wsPhone || DEMO_FARMER_PHONE,
        });
        const addrIds = new Set(baseAddresses.map((a) => a.id));
        const bkgIds = new Set(baseBookings.map((b) => b.id));
        const ntfIds = new Set(baseNotifications.map((n) => n.id));
        const revIds = new Set(baseReviews.map((r) => r.id));
        const hasDefaultAddr = baseAddresses.some((a) => a.roleType === 'farmer' && a.isDefault);

        const mergedAddrs = [
          ...baseAddresses,
          ...demoFarm.addresses
            .filter((a) => !addrIds.has(a.id))
            .map((a, idx) => ({ ...a, isDefault: !hasDefaultAddr && idx === 0 })),
        ];
        const mergedBkgs = [
          ...demoFarm.bookings.filter((b) => !bkgIds.has(b.id)),
          ...baseBookings,
        ];
        const mergedNotifs = [
          ...demoFarm.notifications.filter((n) => !ntfIds.has(n.id)),
          ...baseNotifications,
        ];
        const mergedRevs = [
          ...baseReviews,
          ...DEMO_REVIEWS.filter((r) => !revIds.has(r.id)),
        ];
        const nextWs: LocalPhoneWorkspace = {
          profile,
          privateInfo: privateInfo ?? {
            uid: profile.uid,
            email: '',
            phone: wsPhone,
            providerPhone: '',
            address: formatSavedAddress(mergedAddrs[0]),
            updatedAt: new Date().toISOString(),
          },
          addresses: mergedAddrs,
          activeAddressId: existingWs?.activeAddressId || mergedAddrs.find((a) => a.isDefault)?.id,
          services: baseServices,
          bookings: mergedBkgs,
          reviews: mergedRevs,
          notifications: mergedNotifs,
        };
        writeLocalPhoneWorkspace(wsPhone, nextWs);
        applyLocalWorkspace(nextWs);
      }
      setActionBanner(xt.demoLoadedBanner);
      return;
    }

    await seedDemoWorkspaceForFirebaseUser({
      uid: user.uid,
      role: profile.role,
      isAdmin,
      isVerifiedProvider: profile.verificationStatus === 'verified',
      farmerName: getFarmerNameForProfile(profile, user.displayName || 'Ramesh Gowda'),
      farmerPhone: privateInfo?.phone || DEMO_FARMER_PHONE,
      providerName: getProviderNameForProfile(profile, user.displayName || 'Mahesh Kumar'),
      businessName: profile.businessName || 'Kaveri Agro Machinery',
      providerPhone: privateInfo?.providerPhone || privateInfo?.phone || DEMO_PROVIDER_PHONE,
      existingAddresses: savedAddresses,
      existingServices: providerServices,
      existingBookings: profile.role === 'provider' ? providerBookings : farmerBookings,
    });
    await Promise.all([loadCatalog(), loadUserWorkspace(user, isAdmin)]);
    setActionBanner(xt.demoLoadedBanner);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F9F7] text-[#111C16]">
        <header className="bg-white border-b border-[#E2E8E4]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Tractor className="w-4 h-4" />
            </span>
            <span className="text-xl font-bold tracking-tight text-[#111C16] font-display">
              AgriConnect
            </span>
          </div>
        </header>
        <div className="max-w-[1280px] w-full mx-auto px-6 py-16">
          <div className="h-64 bg-white border border-[#E2E8E4] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!otpVerified || !profile) {
    return (
      <LoginGateView
        key={user?.uid || 'guest_gate'}
        user={user}
        existingProfile={profile}
        initialPhone={privateInfo?.phone || activePhone}
        initialRole={loginSelectedRole}
        language={language}
        onChangeLanguage={handleLanguageChange}
        t={t}
        onPhoneOtpVerified={handlePhoneOtpVerified}
        onDemoQuickLogin={handleDemoQuickLogin}
        onSignInGoogle={handleSignIn}
        onSignOut={handleSignOut}
        onCompleteOnboarding={handleSaveProfile}
      />
    );
  }

  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  const openAddressBook = (initialView: 'list' | 'add' = 'list') => {
    setAddressBookInitialView(initialView);
    setShowAddressBookModal(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F7] text-[#111C16]">
      <TopNav
        activeView={activeView}
        onNavigate={handleNavigate}
        user={user}
        isAuthenticated={Boolean(user || profile)}
        role={profile.role}
        isAdmin={isAdmin}
        unreadNotifications={unreadNotificationCount}
        language={language}
        onOpenNotifications={() => setShowNotificationsModal(true)}
        onOpenAuthOrProfile={() => setShowProfileModal(true)}
        t={t}
      />

      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-16 z-20 bg-amber-50 border-b border-amber-300 px-4 py-2.5 text-center text-xs font-medium text-amber-950"
        >
          Map usage limit reached for this Google Maps preview key.{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold"
          >
            Learn how to switch to your own Google Cloud project key
          </a>
          .
        </div>
      )}

      {actionBanner && (
        <div className="bg-emerald-50 border-b border-emerald-700/20 px-4 py-2 text-center text-xs font-medium text-emerald-900 flex items-center justify-center gap-4">
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'marketplace' && profile.role === 'farmer' ? (
          <MarketplaceView
            user={user}
            profile={profile}
            privateInfo={privateInfo}
            savedAddresses={savedAddresses}
            activeAddress={activeAddress}
            isAdmin={isAdmin}
            language={language}
            onChangeLanguage={handleLanguageChange}
            t={t}
            categories={categories}
            services={services}
            usingFallbackCatalog={usingFallbackCatalog}
            reviews={reviews}
            notifications={notifications}
            selectedHub={selectedHub}
            onSelectAddress={handleSelectAddress}
            onOpenAddressBook={openAddressBook}
            onOpenNotifications={() => setShowNotificationsModal(true)}
            onRequireSignIn={() => setShowProfileModal(true)}
            onSeedCatalog={handleSeedCatalog}
            onCreateBooking={handleCreateBooking}
            onSubmitReport={handleSubmitReport}
            onViewBookings={() => setActiveView('bookings')}
          />
        ) : activeView === 'bookings' && profile.role === 'farmer' ? (
          <FarmerBookingsView
            t={t}
            language={language}
            bookings={farmerBookings}
            services={services}
            farmerFallbackLat={activeAddress?.lat ?? selectedHub.lat}
            farmerFallbackLng={activeAddress?.lng ?? selectedHub.lng}
            onCancelBooking={handleCancelBooking}
            onSubmitReview={handleSubmitReview}
            onBrowseMarketplace={() => setActiveView('marketplace')}
            onLoadDemoData={handleLoadDemoData}
          />
        ) : activeView === 'admin' && isAdmin ? (
          <AdminConsoleView
            users={adminUsers}
            categories={adminCategories}
            services={adminServices}
            bookings={adminBookings}
            reports={adminReports}
            onVerifyProvider={handleVerifyProvider}
            onToggleServiceActive={handleToggleServiceActive}
            onSaveCategory={handleSaveCategory}
            onResolveReport={handleResolveReport}
            onUpdateBookingStatus={handleAdminBookingStatus}
            onSeedCatalog={handleSeedCatalog}
          />
        ) : profile.role === 'provider' ? (
          <ProviderHubView
            t={t}
            language={language}
            onChangeLanguage={handleLanguageChange}
            profile={profile}
            savedAddresses={savedAddresses}
            activeAddress={activeAddress}
            myServices={providerServices}
            incomingBookings={providerBookings}
            onOpenAddressBook={openAddressBook}
            onOpenProfileModal={() => setShowProfileModal(true)}
            onSaveService={handleSaveService}
            onToggleAvailability={handleToggleAvailability}
            onToggleDisabled={handleToggleDisabled}
            onDeleteService={handleDeleteService}
            onUpdateBookingStatus={handleProviderBookingStatus}
            onLoadDemoData={handleLoadDemoData}
          />
        ) : (
          <MarketplaceView
            user={user}
            profile={profile}
            privateInfo={privateInfo}
            savedAddresses={savedAddresses}
            activeAddress={activeAddress}
            isAdmin={isAdmin}
            language={language}
            onChangeLanguage={handleLanguageChange}
            t={t}
            categories={categories}
            services={services}
            usingFallbackCatalog={usingFallbackCatalog}
            reviews={reviews}
            notifications={notifications}
            selectedHub={selectedHub}
            onSelectAddress={handleSelectAddress}
            onOpenAddressBook={openAddressBook}
            onOpenNotifications={() => setShowNotificationsModal(true)}
            onRequireSignIn={() => setShowProfileModal(true)}
            onSeedCatalog={handleSeedCatalog}
            onCreateBooking={handleCreateBooking}
            onSubmitReport={handleSubmitReport}
            onViewBookings={() => setActiveView('bookings')}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E8E4] bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#4A5951]">
          <span>AgriConnect — Connecting Farmers with the Services They Need</span>
          <div className="flex items-center gap-5">
            {profile.role === 'provider' ? (
              <button
                type="button"
                onClick={() => handleNavigate('provider')}
                className="hover:text-[#111C16] cursor-pointer"
              >
                {t.nav.providerHub}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNavigate('marketplace')}
                  className="hover:text-[#111C16] cursor-pointer"
                >
                  {t.nav.marketplace}
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('bookings')}
                  className="hover:text-[#111C16] cursor-pointer"
                >
                  {t.nav.bookings}
                </button>
              </>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="hover:text-[#111C16] cursor-pointer"
              >
                {t.nav.adminConsole}
              </button>
            )}
          </div>
        </div>
      </footer>

      <ProfileModal
        key={`${user?.uid ?? profile?.uid ?? 'anon'}_${profile?.updatedAt ? 'loaded' : 'init'}_${showProfileModal}`}
        open={showProfileModal}
        user={user}
        profile={profile}
        privateInfo={privateInfo}
        savedAddresses={savedAddresses}
        isAdmin={isAdmin}
        currentLanguage={language}
        t={t}
        bookingCount={new Set([...farmerBookings, ...providerBookings].map((b) => b.id)).size}
        onClearBookings={handleClearBookings}
        onLoadDemoData={handleLoadDemoData}
        onOpenAddressBook={() => openAddressBook('list')}
        onChangeLanguage={handleLanguageChange}
        onClose={() => setShowProfileModal(false)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
      />

      <AddressBookModal
        key={`${profile.uid}_${profile.role}_${addressBookInitialView}_${showAddressBookModal}`}
        open={showAddressBookModal}
        roleType={profile.role}
        language={language}
        t={t}
        addresses={savedAddresses}
        activeAddressId={activeAddress?.id ?? null}
        initialView={addressBookInitialView}
        onClose={() => setShowAddressBookModal(false)}
        onSelectAddress={handleSelectAddress}
        onSaveAddress={handleSaveAddress}
        onDeleteAddress={handleDeleteAddress}
      />

      <NotificationsModal
        open={showNotificationsModal}
        t={t}
        notifications={notifications}
        onClose={() => setShowNotificationsModal(false)}
        onMarkRead={handleMarkNotificationRead}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AgriConnectApp />
    </ErrorBoundary>
  );
}
