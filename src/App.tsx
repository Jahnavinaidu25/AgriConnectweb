import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AddressBookModal, type AddressDraftInput } from './components/AddressBookModal';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AgriConnectLogo } from './components/AgriConnectLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FarmerBookingsView } from './components/FarmerBookingsView';
import { LoginGateView, OnboardingRoleSelection, PortalAuthMode } from './components/LoginGateView';
import { MarketplaceView } from './components/MarketplaceView';
import { NotificationsModal, ProfileModal } from './components/ProfileAndNotificationsModal';
import { ProviderHubView } from './components/ProviderHubView';
import { SiteBackground } from './components/SiteBackground';
import { AppView, TopNav } from './components/TopNav';
import { DEFAULT_CATEGORIES, LOCATION_HUBS, LocationHub } from './data/catalog';
import { EXTRA_TRANSLATIONS } from './data/extraTranslations';
import { TRANSLATIONS } from './data/i18n';
import { auth, logOut, signInWithGoogle } from './lib/firebase';
import {
  clearPhoneApiSession,
  clearSyncedBookings,
  createSyncedBooking,
  deleteSyncedService,
  ensurePhoneApiSession,
  fetchMySyncedServices,
  fetchSyncedBookingsAndNotifications,
  fetchSyncedServices,
  markSyncedBookingReviewed,
  markSyncedNotificationRead,
  subscribeToBookingSyncStream,
  syncActorProfileToBackend,
  updateSyncedBookingStatus,
  updateSyncedServiceFlags,
  upsertSyncedService,
} from './services/bookingSyncService';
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
  doesBookingExistInFirestore,
  doesServiceExistInFirestore,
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

const LEGACY_DEMO_PHONES = new Set(['9845011111', '9845022222']);

function readAllLocalProviderWorkspaces(): { phoneDigits: string; ws: LocalPhoneWorkspace }[] {
  const result: { phoneDigits: string; ws: LocalPhoneWorkspace }[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith('agriconnect_phone_ws_')) continue;
      const phoneDigits = k.replace('agriconnect_phone_ws_', '');
      if (LEGACY_DEMO_PHONES.has(phoneDigits)) continue;
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as LocalPhoneWorkspace;
      if (parsed && parsed.profile) {
        result.push({
          phoneDigits,
          ws: {
            ...parsed,
            services: (parsed.services ?? []).filter((s) => !s.id.startsWith('svc_demo_')),
          },
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  return result;
}

function recordTimestampMs(ts: unknown): number {
  if (ts === null || ts === undefined) return Date.now();
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function mergeBookingsNewest(primary: Booking[], fallback: Booking[]): Booking[] {
  const seen = new Set<string>();
  const merged: Booking[] = [];
  for (const item of [...primary, ...fallback]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => recordTimestampMs(b.createdAt) - recordTimestampMs(a.createdAt));
}

function notificationDedupeKey(item: AppNotification): string {
  if (item.bookingId && item.type && item.recipientId) {
    return `bk:${item.recipientId}:${item.bookingId}:${item.type}`;
  }
  return `id:${item.id}`;
}

function mergeNotificationsNewest(
  primary: AppNotification[],
  fallback: AppNotification[],
): AppNotification[] {
  const byKey = new Map<string, number>();
  const merged: AppNotification[] = [];
  for (const item of [...primary, ...fallback]) {
    const key = notificationDedupeKey(item);
    const existingIdx = byKey.get(key);
    if (existingIdx === undefined) {
      byKey.set(key, merged.length);
      merged.push(item);
    } else {
      const existing = merged[existingIdx];
      if (item.isRead && !existing.isRead) {
        merged[existingIdx] = { ...existing, isRead: true };
      }
    }
  }
  return merged.sort((a, b) => recordTimestampMs(b.createdAt) - recordTimestampMs(a.createdAt));
}

function upsertBookingInList(list: Booking[], nextBooking: Booking): Booking[] {
  const idx = list.findIndex((b) => b.id === nextBooking.id);
  if (idx === -1) {
    return mergeBookingsNewest([nextBooking], list);
  }
  const next = [...list];
  next[idx] = nextBooking;
  return next;
}

const BOOKINGS_RESET_KEY = 'agriconnect_bookings_reset_v1';
const DEMO_CLEANUP_KEY = 'village_agri_demo_cleaned_v1';

function cleanupLegacyDemoStorage(): void {
  try {
    if (window.localStorage.getItem(DEMO_CLEANUP_KEY) === 'done') return;

    const keysToCheck: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k) keysToCheck.push(k);
    }
    keysToCheck.forEach((k) => {
      if (
        k.startsWith('agriconnect_fb_demo_bookings_') ||
        k === 'agriconnect_phone_ws_9845011111' ||
        k === 'agriconnect_phone_ws_9845022222'
      ) {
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
              services: (parsed.services ?? []).filter((s) => !s.id.startsWith('svc_demo_')),
              bookings: (parsed.bookings ?? []).filter((b) => !b.id.startsWith('bkg_demo_')),
              reviews: (parsed.reviews ?? []).filter((r) => !r.id.startsWith('rev_demo_')),
              notifications: (parsed.notifications ?? []).filter(
                (n) => !n.id.startsWith('ntf_demo_'),
              ),
            }),
          );
        } catch {
          // ignore malformed local workspace
        }
      }
    });

    const activeSessPhone = normalizePhoneDigits(
      window.sessionStorage.getItem('agriconnect_active_phone') ||
        window.localStorage.getItem('agriconnect_session_phone') ||
        '',
    );
    if (LEGACY_DEMO_PHONES.has(activeSessPhone)) {
      window.sessionStorage.removeItem('agriconnect_active_phone');
      window.sessionStorage.removeItem('agriconnect_otp_verified');
      window.localStorage.removeItem('agriconnect_session_phone');
      window.localStorage.removeItem('agriconnect_session_otp_verified');
    }

    window.localStorage.setItem(DEMO_CLEANUP_KEY, 'done');
  } catch {
    // ignore storage errors
  }
}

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

function getStoredPendingAuthMode(): PortalAuthMode | null {
  try {
    const val = window.sessionStorage.getItem('agriconnect_pending_auth_mode');
    return val === 'login' || val === 'register' ? val : null;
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
  const [dbServicesSnapshot, setDbServicesSnapshot] = useState<ServiceListing[]>([]);
  const [cloudServices, setCloudServices] = useState<ServiceListing[]>([]);
  const [usingFallbackCatalog, setUsingFallbackCatalog] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);

  const [farmerBookings, setFarmerBookings] = useState<Booking[]>([]);
  const [providerServices, setProviderServices] = useState<ServiceListing[]>([]);
  const [providerBookings, setProviderBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [backendSessionVersion, setBackendSessionVersion] = useState(0);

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
  const [loginGateError, setLoginGateError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const notifHydratedUidRef = useRef<string | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const provBookingsHydratedUidRef = useRef<string | null>(null);
  const seenProvBookingIdsRef = useRef<Set<string>>(new Set());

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
    const cleanServices = (ws.services ?? []).filter((s) => !s.id.startsWith('svc_demo_'));
    const cleanBookings = (ws.bookings ?? []).filter((b) => !b.id.startsWith('bkg_demo_'));
    const cleanReviews = (ws.reviews ?? []).filter((r) => !r.id.startsWith('rev_demo_'));
    const cleanNotifications = (ws.notifications ?? []).filter(
      (n) => !n.id.startsWith('ntf_demo_'),
    );

    setFarmerBookings((prev) =>
      mergeBookingsNewest(
        prev.filter((b) => b.farmerId === ws.profile.uid && !b.id.startsWith('bkg_demo_')),
        cleanBookings.filter((b) => b.farmerId === ws.profile.uid),
      ),
    );
    setProviderServices(cleanServices);
    setProviderBookings((prev) =>
      mergeBookingsNewest(
        prev.filter((b) => b.providerId === ws.profile.uid && !b.id.startsWith('bkg_demo_')),
        cleanBookings.filter((b) => b.providerId === ws.profile.uid),
      ),
    );
    setNotifications((prev) => {
      const seen = new Set(prev.map((n) => n.id));
      return [...prev, ...cleanNotifications.filter((n) => !seen.has(n.id))];
    });
    const matchedHub = LOCATION_HUBS.find(
      (h) => h.district === (chosen?.district || ws.profile.district),
    );
    if (matchedHub) setSelectedHub(matchedHub);
    if (ws.profile.preferredLanguage) {
      setLanguage(ws.profile.preferredLanguage);
    }
    if (cleanServices.length > 0) {
      const localIds = new Set(cleanServices.map((s) => s.id));
      setServices((prev) => [...cleanServices, ...prev.filter((s) => !localIds.has(s.id))]);
    }
    if (cleanReviews.length > 0) {
      const localRevIds = new Set(cleanReviews.map((r) => r.id));
      setReviews((prev) => [...cleanReviews, ...prev.filter((r) => !localRevIds.has(r.id))]);
    }
  }, []);

  const mergeMarketplaceCatalog = useCallback(
    (dbSvcs: ServiceListing[], syncedCloudSvcs: ServiceListing[] = []): ServiceListing[] => {
      const localWs = !user && activePhone ? readLocalPhoneWorkspace(activePhone) : null;
      const allLocalProviders = !user ? readAllLocalProviderWorkspaces() : [];
      const seenIds = new Set<string>();
      const primarySvcs: ServiceListing[] = [];

      const pushUnique = (list?: ServiceListing[]) => {
        if (!list) return;
        for (const s of list) {
          if (s.id.startsWith('svc_demo_')) continue;
          if (!seenIds.has(s.id)) {
            seenIds.add(s.id);
            primarySvcs.push(s);
          }
        }
      };

      pushUnique(dbSvcs);
      pushUnique(syncedCloudSvcs);
      pushUnique(localWs?.services);
      for (const entry of allLocalProviders) {
        pushUnique(entry.ws.services);
      }

      return primarySvcs;
    },
    [activePhone, user],
  );

  const loadCloudServices = useCallback(async () => {
    try {
      const list = await fetchSyncedServices();
      setCloudServices(list);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    setServices(mergeMarketplaceCatalog(dbServicesSnapshot, cloudServices));
  }, [dbServicesSnapshot, cloudServices, mergeMarketplaceCatalog]);

  const loadCatalog = useCallback(async () => {
    try {
      cleanupLegacyDemoStorage();
      const [dbCats, dbSvcs, dbRevs, syncedSvcs] = await Promise.all([
        fetchCategories(false),
        fetchActiveServices(),
        fetchReviews(),
        fetchSyncedServices().catch(() => [] as ServiceListing[]),
      ]);
      setCategories(dbCats.length > 0 ? dbCats : DEFAULT_CATEGORIES);
      setDbServicesSnapshot(dbSvcs);
      setCloudServices(syncedSvcs);
      setServices(mergeMarketplaceCatalog(dbSvcs, syncedSvcs));
      setUsingFallbackCatalog(false);

      const localWs = !user && activePhone ? readLocalPhoneWorkspace(activePhone) : null;
      const localRevs = (localWs?.reviews ?? []).filter((r) => !r.id.startsWith('rev_demo_'));
      const localRevIds = new Set(localRevs.map((r) => r.id));
      const combinedRevs = [...localRevs, ...dbRevs.filter((r) => !localRevIds.has(r.id))];
      setReviews(combinedRevs);
    } catch (err) {
      console.error('Catalog load notice:', err);
    }
  }, [activePhone, user, mergeMarketplaceCatalog]);

  // Real-time service listing subscription
  useEffect(() => {
    void loadCatalog();
    const unsubServices = subscribeToActiveServices(
      (dbSvcs) => {
        setDbServicesSnapshot(dbSvcs);
        setUsingFallbackCatalog(false);
      },
      (err) => {
        console.warn('Services snapshot fallback:', err);
      },
    );
    return () => unsubServices();
  }, [loadCatalog]);

  const syncCloudBookingsState = useCallback(
    async (currentUid: string) => {
      try {
        const synced = await fetchSyncedBookingsAndNotifications();
        setFarmerBookings((prev) =>
          mergeBookingsNewest(
            prev.filter((b) => b.farmerId === currentUid),
            synced.farmerBookings.filter((b) => b.farmerId === currentUid),
          ),
        );
        setProviderBookings((prev) =>
          mergeBookingsNewest(
            prev.filter((b) => b.providerId === currentUid),
            synced.providerBookings.filter((b) => b.providerId === currentUid),
          ),
        );
        setNotifications((prev) =>
          mergeNotificationsNewest(
            prev,
            synced.notifications.filter((n) => n.recipientId === currentUid),
          ),
        );
      } catch (err) {
        console.warn('Cloud booking sync notice:', err);
      }
    },
    [],
  );

  const loadUserWorkspace = useCallback(
    async (currentUser: User, adminFlag: boolean) => {
      const [
        { profile: userProf, privateInfo: priv },
        addrs,
        pSvcs,
        cloudMineSvcs,
        fsFarmerB,
        fsProvB,
        fsNotifs,
      ] = await Promise.all([
        fetchUserProfile(currentUser.uid),
        fetchUserAddresses(currentUser.uid).catch(() => [] as SavedAddress[]),
        fetchProviderServices(currentUser.uid),
        fetchMySyncedServices().catch(() => [] as ServiceListing[]),
        fetchFarmerBookings(currentUser.uid).catch(() => [] as Booking[]),
        fetchProviderBookings(currentUser.uid).catch(() => [] as Booking[]),
        fetchNotifications(currentUser.uid).catch(() => [] as AppNotification[]),
      ]);

      cleanupLegacyDemoStorage();
      try {
        if (window.localStorage.getItem(BOOKINGS_RESET_KEY) !== 'done') {
          clearAllLocalBookingsData();
          window.localStorage.setItem(BOOKINGS_RESET_KEY, 'done');
        }
      } catch {
        // ignore
      }

      const pSvcIds = new Set(pSvcs.map((s) => s.id));
      const missingInFirestore = cloudMineSvcs.filter(
        (s) => s.providerId === currentUser.uid && !pSvcIds.has(s.id),
      );
      if (missingInFirestore.length > 0) {
        void Promise.allSettled(missingInFirestore.map((svc) => ensureServiceDocInFirestore(svc)));
      }
      const mergedProvSvcs = [...pSvcs, ...cloudMineSvcs.filter((s) => !pSvcIds.has(s.id))];

      setProfile(userProf);
      setPrivateInfo(priv);
      setSavedAddresses(addrs);
      const roleAddrs = userProf ? addrs.filter((a) => a.roleType === userProf.role) : addrs;
      const defaultAddr = roleAddrs.find((a) => a.isDefault) || roleAddrs[0] || null;
      setActiveAddressId(defaultAddr?.id ?? null);
      setProviderServices(mergedProvSvcs);

      // Hydrate bookings & notifications immediately from Firestore first
      setFarmerBookings((prev) =>
        mergeBookingsNewest(fsFarmerB, prev.filter((b) => b.farmerId === currentUser.uid)),
      );
      setProviderBookings((prev) =>
        mergeBookingsNewest(fsProvB, prev.filter((b) => b.providerId === currentUser.uid)),
      );
      setNotifications((prev) => mergeNotificationsNewest(fsNotifs, prev));

      if (userProf) {
        await syncActorProfileToBackend({
          email: priv?.email ?? currentUser.email ?? '',
          phone: priv?.phone ?? '',
          providerPhone: priv?.providerPhone ?? priv?.phone ?? '',
          role: userProf.role,
          displayName: userProf.displayName,
        });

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

      await syncCloudBookingsState(currentUser.uid);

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
    },
    [syncCloudBookingsState],
  );

  // Real-time Firestore bookings & notifications listeners (no page refresh required)
  useEffect(() => {
    if (!authReady || !user?.uid || !profile?.uid) {
      notifHydratedUidRef.current = null;
      seenNotifIdsRef.current = new Set();
      provBookingsHydratedUidRef.current = null;
      seenProvBookingIdsRef.current = new Set();
      return;
    }

    const uid = user.uid;

    const unsubNotifs = subscribeToNotifications(
      uid,
      (fsNotifs) => {
        if (notifHydratedUidRef.current !== uid) {
          notifHydratedUidRef.current = uid;
          seenNotifIdsRef.current = new Set(
            fsNotifs.flatMap((n) => [n.id, notificationDedupeKey(n)]),
          );
        } else {
          const freshUnread = fsNotifs.filter(
            (n) =>
              !n.isRead &&
              !seenNotifIdsRef.current.has(n.id) &&
              !seenNotifIdsRef.current.has(notificationDedupeKey(n)),
          );
          fsNotifs.forEach((n) => {
            seenNotifIdsRef.current.add(n.id);
            seenNotifIdsRef.current.add(notificationDedupeKey(n));
          });
          if (freshUnread.length > 0) {
            const newest = freshUnread[0];
            setActionBanner(`${newest.title} — ${newest.message}`);
          }
        }
        setNotifications((prev) => mergeNotificationsNewest(fsNotifs, prev));
      },
      (err) => console.warn('Notifications snapshot notice:', err),
    );

    const unsubRoleBookings =
      profile.role === 'provider'
        ? subscribeToProviderBookings(
            uid,
            (fsProvBookings) => {
              const strictMine = fsProvBookings.filter((b) => b.providerId === uid);
              if (provBookingsHydratedUidRef.current !== uid) {
                provBookingsHydratedUidRef.current = uid;
                seenProvBookingIdsRef.current = new Set(strictMine.map((b) => b.id));
              } else {
                const freshPending = strictMine.filter(
                  (b) => b.status === 'pending' && !seenProvBookingIdsRef.current.has(b.id),
                );
                strictMine.forEach((b) => seenProvBookingIdsRef.current.add(b.id));
                if (freshPending.length > 0) {
                  const newestReq = freshPending[0];
                  setActionBanner(
                    `New booking request from ${newestReq.farmerName} for ${newestReq.serviceTitle}.`,
                  );
                }
              }
              setProviderBookings((prev) =>
                mergeBookingsNewest(
                  strictMine,
                  prev.filter((b) => b.providerId === uid),
                ),
              );
            },
            (err) => console.warn('Provider bookings snapshot notice:', err),
          )
        : subscribeToFarmerBookings(
            uid,
            (fsFarmerBookings) => {
              const strictMine = fsFarmerBookings.filter((b) => b.farmerId === uid);
              setFarmerBookings((prev) =>
                mergeBookingsNewest(
                  strictMine,
                  prev.filter((b) => b.farmerId === uid),
                ),
              );
            },
            (err) => console.warn('Farmer bookings snapshot notice:', err),
          );

    return () => {
      unsubNotifs();
      unsubRoleBookings();
    };
  }, [authReady, user?.uid, profile?.uid, profile?.role]);

  // Real-time SSE bookings, status updates & notifications sync for BOTH Firebase and Phone users
  useEffect(() => {
    if (!authReady || !profile?.uid) return;
    if (!user?.uid && backendSessionVersion === 0) return;

    void syncCloudBookingsState(profile.uid);
    void loadCloudServices();

    const unsubStream = subscribeToBookingSyncStream({
      onBookingEvent: (event) => {
        if (event.type === 'bookings_cleared') {
          setFarmerBookings([]);
          setProviderBookings([]);
          setNotifications([]);
          return;
        }
        const incoming = event.booking;
        if (!incoming) return;

        if (incoming.farmerId === profile.uid) {
          setFarmerBookings((prev) => upsertBookingInList(prev, incoming));
        }
        if (incoming.providerId === profile.uid) {
          setProviderBookings((prev) => upsertBookingInList(prev, incoming));
        }
        if (event.notification && event.notification.recipientId === profile.uid) {
          const nextNotif = event.notification;
          const dedupeKey = notificationDedupeKey(nextNotif);
          const alreadySeen =
            seenNotifIdsRef.current.has(nextNotif.id) || seenNotifIdsRef.current.has(dedupeKey);
          seenNotifIdsRef.current.add(nextNotif.id);
          seenNotifIdsRef.current.add(dedupeKey);
          setNotifications((prev) => mergeNotificationsNewest(prev, [nextNotif]));
          if (!alreadySeen && !nextNotif.isRead) {
            setActionBanner(`${nextNotif.title} — ${nextNotif.message}`);
          }
        }
      },
      onServiceEvent: () => {
        void loadCloudServices();
        if (profile.role === 'provider') {
          void fetchMySyncedServices().then((mine) => {
            if (mine.length > 0) {
              setProviderServices((prev) => {
                const mineIds = new Set(mine.map((s) => s.id));
                return [...mine, ...prev.filter((s) => !mineIds.has(s.id))];
              });
            }
          });
        }
      },
      onReconnect: () => {
        void syncCloudBookingsState(profile.uid);
        void loadCloudServices();
      },
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncCloudBookingsState(profile.uid);
        void loadCloudServices();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      unsubStream();
    };
  }, [authReady, profile?.uid, profile?.role, user?.uid, backendSessionVersion, syncCloudBookingsState, loadCloudServices]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        cleanupLegacyDemoStorage();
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
        const existingWs = storedVerified && storedPhone ? readLocalPhoneWorkspace(storedPhone) : null;
        if (existingWs) {
          applyLocalWorkspace(existingWs);
          setOtpVerified(true);
          setActiveView(existingWs.profile.role === 'provider' ? 'provider' : 'marketplace');
          setAuthReady(true);
          void (async () => {
            try {
              await ensurePhoneApiSession({
                phone: storedPhone,
                role: existingWs.profile.role,
                displayName: existingWs.profile.displayName,
              });
              setBackendSessionVersion((v) => v + 1);
              const cloudMine = await fetchMySyncedServices().catch(() => [] as ServiceListing[]);
              if (cloudMine.length > 0) {
                const cloudIds = new Set(cloudMine.map((s) => s.id));
                setProviderServices([...cloudMine, ...existingWs.services.filter((s) => !cloudIds.has(s.id))]);
              }
            } catch (err) {
              console.warn('Phone session restore notice:', err);
              window.setTimeout(() => {
                void ensurePhoneApiSession({
                  phone: storedPhone,
                  role: existingWs.profile.role,
                  displayName: existingWs.profile.displayName,
                })
                  .then((session) => {
                    if (session) setBackendSessionVersion((v) => v + 1);
                  })
                  .catch(() => null);
              }, 1500);
            }
          })();
          return;
        } else {
          clearPhoneApiSession();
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
        setBackendSessionVersion((v) => v + 1);

        const pendingSel = getStoredPendingLoginRole();
        const pendingMode = getStoredPendingAuthMode();
        try {
          window.sessionStorage.removeItem('agriconnect_pending_login_role');
          window.sessionStorage.removeItem('agriconnect_pending_auth_mode');
        } catch {
          // ignore
        }

        if (userProf) {
          const existingRoleLabel =
            userProf.role === 'provider' ? 'Service Provider' : 'Farmer';

          if (pendingMode === 'register') {
            await logOut();
            clearPhoneApiSession();
            setOtpVerified(false);
            setProfile(null);
            setPrivateInfo(null);
            setLoginGateError(
              `This Google account is already registered as a ${existingRoleLabel}. Please switch to Login in the ${existingRoleLabel} portal.`,
            );
            setAuthReady(true);
            return;
          }

          if (pendingSel && userProf.role !== pendingSel && !adminFlag) {
            await logOut();
            clearPhoneApiSession();
            setOtpVerified(false);
            setProfile(null);
            setPrivateInfo(null);
            setLoginGateError(
              `This Google account is registered as a ${existingRoleLabel}. Please use the ${existingRoleLabel} Login portal.`,
            );
            setAuthReady(true);
            return;
          }

          setLoginGateError(null);
          setOtpVerified(true);
          persistPhoneSession(userPriv?.phone || '', true);
          setActiveView(userProf.role === 'provider' ? 'provider' : 'marketplace');
        } else {
          if (pendingMode === 'login') {
            await logOut();
            clearPhoneApiSession();
            setOtpVerified(false);
            const targetPortalLabel =
              pendingSel === 'provider' ? 'Service Provider' : 'Farmer';
            setLoginGateError(
              `No ${targetPortalLabel} account found for this Google account. Switch to Register to create one.`,
            );
            setAuthReady(true);
            return;
          }
          if (pendingSel) {
            setLoginSelectedRole(pendingSel);
          }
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

  const handleSignIn = async (
    selectedSelection: OnboardingRoleSelection = loginSelectedRole,
    authMode: PortalAuthMode = 'login',
  ) => {
    setLoginGateError(null);
    setLoginSelectedRole(selectedSelection === 'provider' ? 'provider' : 'farmer');
    try {
      window.sessionStorage.setItem('agriconnect_pending_login_role', selectedSelection);
      window.sessionStorage.setItem('agriconnect_pending_auth_mode', authMode);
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
    authMode: PortalAuthMode = 'login',
  ): Promise<'entered' | 'needs_onboarding'> => {
    setLoginGateError(null);
    setLoginSelectedRole(selectedSelection === 'provider' ? 'provider' : 'farmer');
    setActivePhone(verifiedPhone);
    try {
      window.sessionStorage.setItem('agriconnect_active_phone', verifiedPhone);
      window.sessionStorage.setItem('agriconnect_pending_login_role', selectedSelection);
    } catch {
      // ignore
    }

    if (user && profile) {
      const existingRoleLabel = profile.role === 'provider' ? 'Service Provider' : 'Farmer';
      if (profile.role !== selectedSelection) {
        throw new Error(
          `This account is registered as a ${existingRoleLabel}. Please use the ${existingRoleLabel} portal.`,
        );
      }
      if (authMode === 'register') {
        throw new Error(
          `An account is already registered as a ${existingRoleLabel}. Please switch to Login.`,
        );
      }

      persistPhoneSession(verifiedPhone, true);
      setOtpVerified(true);
      try {
        window.sessionStorage.removeItem('agriconnect_pending_login_role');
      } catch {
        // ignore
      }

      const needsPhoneSync = !privateInfo?.phone || privateInfo.phone === 'Not provided';
      if (needsPhoneSync) {
        await saveUserProfile({
          uid: user.uid,
          existingProfile: profile,
          displayName: profile.displayName,
          photoUrl: profile.photoUrl,
          role: profile.role,
          allowedRoles: [profile.role],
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
          phone: verifiedPhone,
          providerPhone: privateInfo?.providerPhone ?? privateInfo?.phone ?? verifiedPhone,
          address: privateInfo?.address ?? '',
        });
      }
      setActiveView(profile.role === 'provider' ? 'provider' : 'marketplace');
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

      cleanupLegacyDemoStorage();
      const resolvedWs = readLocalPhoneWorkspace(verifiedPhone);

      if (resolvedWs) {
        const existingRole = resolvedWs.profile.role;
        const existingRoleLabel = existingRole === 'provider' ? 'Service Provider' : 'Farmer';
        if (existingRole !== selectedSelection) {
          throw new Error(
            `This phone number is already registered as a ${existingRoleLabel}. Please switch to the ${existingRoleLabel} Login portal.`,
          );
        }
        if (authMode === 'register') {
          throw new Error(
            `This phone number is already registered as a ${existingRoleLabel}. Please switch to Login.`,
          );
        }

        await ensurePhoneApiSession({
          phone: verifiedPhone,
          role: existingRole,
          displayName: resolvedWs.profile.displayName,
          mode: 'sync',
        });
        setBackendSessionVersion((v) => v + 1);
        applyLocalWorkspace(resolvedWs);
        persistPhoneSession(verifiedPhone, true);
        setOtpVerified(true);
        try {
          window.sessionStorage.removeItem('agriconnect_pending_login_role');
        } catch {
          // ignore
        }
        setActiveView(existingRole === 'provider' ? 'provider' : 'marketplace');
        return 'entered';
      }

      if (authMode === 'login') {
        const session = await ensurePhoneApiSession({
          phone: verifiedPhone,
          role: selectedSelection,
          displayName: '',
          mode: 'login',
        });
        if (!session?.uid) {
          throw new Error('No account found for this phone number. Please register first.');
        }
        const resolvedRole: UserRole = session.role === 'provider' ? 'provider' : 'farmer';
        if (resolvedRole !== selectedSelection) {
          const oppLabel = resolvedRole === 'provider' ? 'Service Provider' : 'Farmer';
          throw new Error(
            `This phone number is registered as a ${oppLabel}. Please use the ${oppLabel} Login portal.`,
          );
        }
        const nowIso = new Date().toISOString();
        const fallbackHub = LOCATION_HUBS[0];
        const restoredProfile: UserProfile = {
          uid: session.uid,
          displayName: resolvedRole === 'provider' ? 'Service Provider' : 'Farmer',
          photoUrl: '',
          role: resolvedRole,
          allowedRoles: [resolvedRole],
          farmerDisplayName: resolvedRole === 'farmer' ? 'Farmer' : '',
          providerDisplayName: resolvedRole === 'provider' ? 'Service Provider' : '',
          location: fallbackHub.name,
          district: fallbackHub.district,
          preferredLanguage: language,
          businessName: '',
          verificationStatus: 'none',
          serviceRadiusKm: 25,
          licenceNumber: '',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const restoredWs: LocalPhoneWorkspace = {
          profile: restoredProfile,
          privateInfo: {
            uid: session.uid,
            email: '',
            phone: verifiedPhone,
            providerPhone: resolvedRole === 'provider' ? verifiedPhone : '',
            address: fallbackHub.district,
            updatedAt: nowIso,
          },
          addresses: [],
          services: [],
          bookings: [],
          reviews: [],
          notifications: [],
        };
        writeLocalPhoneWorkspace(verifiedPhone, restoredWs);
        setBackendSessionVersion((v) => v + 1);
        applyLocalWorkspace(restoredWs);
        persistPhoneSession(verifiedPhone, true);
        setOtpVerified(true);
        await syncCloudBookingsState(session.uid);
        try {
          window.sessionStorage.removeItem('agriconnect_pending_login_role');
        } catch {
          // ignore
        }
        setActiveView(resolvedRole === 'provider' ? 'provider' : 'marketplace');
        return 'entered';
      }

      // Register mode with no local workspace -> check backend so duplicate / cross-role registrations are blocked immediately
      await ensurePhoneApiSession({
        phone: verifiedPhone,
        role: selectedSelection,
        displayName: '',
        mode: 'register_check',
      });
    }

    return 'needs_onboarding';
  };

  const handleSignOut = async () => {
    clearPhoneApiSession();
    setBackendSessionVersion(0);
    setLoginGateError(null);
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
        state: input.state,
        village: input.village,
        fullAddress: input.fullAddress,
        district: input.district,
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
      state: input.state,
      village: input.village,
      fullAddress: input.fullAddress,
      district: input.district,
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
        displayName: data.displayName || data.farmerDisplayName || data.providerDisplayName || 'villageAgriConnect User',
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
      await ensurePhoneApiSession({
        phone: targetPhone,
        role: safeRole,
        displayName: nextProfile.displayName,
        mode: isInitialOnboarding ? 'register' : 'sync',
      });
      setBackendSessionVersion((v) => v + 1);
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

    const backendCheck = await syncActorProfileToBackend({
      email: user.email ?? '',
      phone: data.phone,
      providerPhone: data.providerPhone || data.phone,
      role: safeRole,
      displayName: data.displayName,
      mode: isInitialOnboarding ? 'register' : 'sync',
    });
    if (!backendCheck.ok) {
      throw new Error(backendCheck.error || 'Unable to save profile for this account role.');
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

    if (user) {
      let svcInFirestore =
        dbServicesSnapshot.some((s) => s.id === params.service.id) ||
        (await doesServiceExistInFirestore(params.service.id));

      if (!svcInFirestore && params.service.providerId === user.uid) {
        await ensureServiceDocInFirestore(params.service)
          .then(() => {
            svcInFirestore = true;
          })
          .catch(() => null);
      }

      if (svcInFirestore) {
        const fsCreated = await createBookingWithNotification({
          service: params.service,
          farmerId: user.uid,
          farmerName: cleanFarmerName,
          farmerPhone: privateInfo?.phone || activePhone || 'Not provided',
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

        setFarmerBookings((prev) => upsertBookingInList(prev, fsCreated.booking));
        if (fsCreated.booking.providerId === profile.uid) {
          setProviderBookings((prev) => upsertBookingInList(prev, fsCreated.booking));
        }
        if (fsCreated.farmerNotification) {
          seenNotifIdsRef.current.add(fsCreated.farmerNotification.id);
          seenNotifIdsRef.current.add(notificationDedupeKey(fsCreated.farmerNotification));
          setNotifications((prev) => mergeNotificationsNewest([fsCreated.farmerNotification!], prev));
        }
        seenNotifIdsRef.current.add(fsCreated.providerNotification.id);
        seenNotifIdsRef.current.add(notificationDedupeKey(fsCreated.providerNotification));

        void createSyncedBooking({
          id: fsCreated.booking.id,
          service: params.service,
          farmerName: cleanFarmerName,
          farmerPhone: privateInfo?.phone || activePhone || 'Not provided',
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
        }).catch((err) => console.warn('Cloud SQL booking mirror notice:', err));
        return;
      }
    }

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '';
      if (wsPhone) {
        await ensurePhoneApiSession({
          phone: wsPhone,
          role: profile.role,
          displayName: profile.displayName,
        });
      }
    }

    const matchedLocalProvider = !user
      ? readAllLocalProviderWorkspaces().find(
          (entry) =>
            entry.ws.profile.uid === params.service.providerId ||
            (params.service.providerId.startsWith('phone_') &&
              entry.phoneDigits ===
                normalizePhoneDigits(params.service.providerId.replace('phone_', ''))),
        )
      : undefined;

    const resolvedProviderPhone =
      matchedLocalProvider?.ws.privateInfo.providerPhone ||
      matchedLocalProvider?.ws.privateInfo.phone ||
      '';

    const { booking: createdBooking, farmerNotification } = await createSyncedBooking({
      service: params.service,
      farmerName: cleanFarmerName,
      farmerPhone: privateInfo?.phone || activePhone || 'Not provided',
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
      providerPhone: resolvedProviderPhone,
    });

    setFarmerBookings((prev) => upsertBookingInList(prev, createdBooking));
    if (createdBooking.providerId === profile.uid) {
      setProviderBookings((prev) => upsertBookingInList(prev, createdBooking));
    }
    if (farmerNotification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === farmerNotification.id) ? prev : [farmerNotification, ...prev],
      );
    }
  };

  const handleCancelBooking = async (booking: Booking) => {
    if (!profile) return;

    if (user && (await doesBookingExistInFirestore(booking.id))) {
      const fsUpdated = await updateBookingStatusWithNotification({
        booking,
        actorUid: user.uid,
        actorRole: 'farmer',
        nextStatus: 'cancelled',
      });
      setFarmerBookings((prev) => upsertBookingInList(prev, fsUpdated.booking));
      if (fsUpdated.booking.providerId === profile.uid) {
        setProviderBookings((prev) => upsertBookingInList(prev, fsUpdated.booking));
      }
      void updateSyncedBookingStatus({
        bookingId: booking.id,
        nextStatus: 'cancelled',
      }).catch(() => null);
      return;
    }

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '';
      if (wsPhone) {
        await ensurePhoneApiSession({
          phone: wsPhone,
          role: profile.role,
          displayName: profile.displayName,
        }).catch(() => null);
      }
    }
    const { booking: updated, notification } = await updateSyncedBookingStatus({
      bookingId: booking.id,
      nextStatus: 'cancelled',
    });
    setFarmerBookings((prev) => upsertBookingInList(prev, updated));
    if (updated.providerId === profile.uid) {
      setProviderBookings((prev) => upsertBookingInList(prev, updated));
    }
    if (notification) {
      setNotifications((prev) =>
        prev.some((n) => n.id === notification.id) ? prev : [notification, ...prev],
      );
    }
  };

  const handleSubmitReview = async (booking: Booking, rating: number, comment: string) => {
    if (!profile) return;
    const cleanFarmerName = getFarmerNameForProfile(profile, user?.displayName || 'Farmer');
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

    if (user && (await doesBookingExistInFirestore(booking.id))) {
      await submitReviewAtomic({
        booking,
        farmerName: cleanFarmerName,
        rating: newReview.rating,
        comment: newReview.comment,
      });
      setFarmerBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? { ...b, hasReview: true, updatedAt: nowIso } : b)),
      );
      void markSyncedBookingReviewed(booking.id).catch(() => null);
    } else {
      try {
        const updated = await markSyncedBookingReviewed(booking.id);
        setFarmerBookings((prev) => upsertBookingInList(prev, updated));
      } catch {
        setFarmerBookings((prev) =>
          prev.map((b) => (b.id === booking.id ? { ...b, hasReview: true, updatedAt: nowIso } : b)),
        );
      }
    }

    setReviews((prev) => [newReview, ...prev.filter((r) => r.id !== newReview.id)]);

    if (!user && activePhone) {
      const ws = readLocalPhoneWorkspace(activePhone);
      if (ws) {
        writeLocalPhoneWorkspace(activePhone, {
          ...ws,
          bookings: ws.bookings.map((b) =>
            b.id === booking.id ? { ...b, hasReview: true, updatedAt: nowIso } : b,
          ),
          reviews: [newReview, ...ws.reviews.filter((r) => r.id !== newReview.id)],
        });
      }
    }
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
    const resolvedId = params.existing?.id ?? makeId('svc');
    const provPhone = privateInfo?.providerPhone || privateInfo?.phone || activePhone || '';

    if (user) {
      await createOrUpdateService({
        id: resolvedId,
        existing: params.existing ?? null,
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

      void upsertSyncedService({
        id: resolvedId,
        providerId: user.uid,
        providerName: resolvedProviderName,
        providerPhone: provPhone,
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
        isActive: true,
      })
        .then(() => loadCloudServices())
        .catch((err) => console.warn('Cloud SQL service mirror notice:', err));
      return;
    }

    const savedToCloud = await upsertSyncedService({
      id: resolvedId,
      providerId: profile.uid,
      providerName: resolvedProviderName,
      providerPhone: provPhone,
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
      isActive: true,
    });

    await loadCloudServices();

    const wsPhone = activePhone || privateInfo?.phone || '9999999999';
    const existingWs = readLocalPhoneWorkspace(wsPhone);
    if (existingWs) {
      const nextServices = params.existing
        ? existingWs.services.map((s) => (s.id === savedToCloud.id ? savedToCloud : s))
        : [savedToCloud, ...existingWs.services];
      const nextWs = { ...existingWs, services: nextServices };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
    } else {
      setProviderServices((prev) =>
        params.existing
          ? prev.map((s) => (s.id === savedToCloud.id ? savedToCloud : s))
          : [savedToCloud, ...prev],
      );
    }
  };

  const handleToggleAvailability = async (svc: ServiceListing) => {
    if (!profile) return;
    const nextAvail = !svc.isAvailable;
    await updateSyncedServiceFlags(svc.id, { isAvailable: nextAvail }).catch(() => null);
    await loadCloudServices();

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nextServices = existingWs.services.map((s) =>
        s.id === svc.id ? { ...s, isAvailable: nextAvail, updatedAt: new Date().toISOString() } : s,
      );
      const nextWs = { ...existingWs, services: nextServices };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }
    await toggleServiceAvailability(svc.id, nextAvail).catch(() => null);
    const refreshedSvcs = await fetchProviderServices(user.uid);
    setProviderServices((prev) => {
      const merged = refreshedSvcs.length > 0 ? refreshedSvcs : prev;
      return merged.map((s) => (s.id === svc.id ? { ...s, isAvailable: nextAvail } : s));
    });
  };

  const handleToggleDisabled = async (svc: ServiceListing) => {
    if (!profile) return;
    const nextDisabled = !svc.isDisabled;
    await updateSyncedServiceFlags(svc.id, { isDisabled: nextDisabled }).catch(() => null);
    await loadCloudServices();

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nextServices = existingWs.services.map((s) =>
        s.id === svc.id ? { ...s, isDisabled: nextDisabled, updatedAt: new Date().toISOString() } : s,
      );
      const nextWs = { ...existingWs, services: nextServices };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }
    await toggleServiceDisabled(svc.id, nextDisabled).catch(() => null);
    const refreshedSvcs = await fetchProviderServices(user.uid);
    setProviderServices((prev) => {
      const merged = refreshedSvcs.length > 0 ? refreshedSvcs : prev;
      return merged.map((s) => (s.id === svc.id ? { ...s, isDisabled: nextDisabled } : s));
    });
  };

  const handleDeleteService = async (svc: ServiceListing) => {
    if (!profile) return;
    await deleteSyncedService(svc.id).catch(() => null);
    await loadCloudServices();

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
    await removeService(svc.id).catch(() => null);
    const refreshedSvcs = await fetchProviderServices(user.uid);
    setProviderServices(refreshedSvcs.filter((s) => s.id !== svc.id));
  };

  const handleProviderBookingStatus = async (
    booking: Booking,
    nextStatus: BookingStatus,
    rejectionReason?: string,
  ) => {
    if (!profile) return;
    const providerPhone = privateInfo?.providerPhone || privateInfo?.phone || '';
    const providerPhotoUrl = profile.providerPhotoUrl || profile.photoUrl || '';

    if (user && (await doesBookingExistInFirestore(booking.id))) {
      const fsUpdated = await updateBookingStatusWithNotification({
        booking,
        actorUid: user.uid,
        actorRole: 'provider',
        nextStatus,
        rejectionReason,
        providerPhone,
        providerPhotoUrl,
      });
      setProviderBookings((prev) => upsertBookingInList(prev, fsUpdated.booking));
      if (fsUpdated.booking.farmerId === profile.uid) {
        setFarmerBookings((prev) => upsertBookingInList(prev, fsUpdated.booking));
      }
      void updateSyncedBookingStatus({
        bookingId: booking.id,
        nextStatus,
        rejectionReason,
        providerPhone,
        providerPhotoUrl,
      }).catch(() => null);
      return;
    }

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '';
      if (wsPhone) {
        await ensurePhoneApiSession({
          phone: wsPhone,
          role: profile.role,
          displayName: profile.displayName,
        }).catch(() => null);
      }
    }

    const { booking: updated } = await updateSyncedBookingStatus({
      bookingId: booking.id,
      nextStatus,
      rejectionReason,
      providerPhone,
      providerPhotoUrl,
    });
    setProviderBookings((prev) => upsertBookingInList(prev, updated));
    if (updated.farmerId === profile.uid) {
      setFarmerBookings((prev) => upsertBookingInList(prev, updated));
    }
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
    setActionBanner('14 agricultural categories synced to Firestore.');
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
    await markSyncedNotificationRead(id).catch(() => null);
    if (user) {
      await markNotificationRead(id).catch(() => null);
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
    clearAllLocalBookingsData();
    if (user) {
      await clearAllUserBookings({
        bookings: [...farmerBookings, ...providerBookings],
        notifications,
      }).catch(() => null);
    }
    await clearSyncedBookings().catch(() => null);
    setFarmerBookings([]);
    setProviderBookings([]);
    setNotifications([]);
    await loadCatalog();
  };



  if (!authReady) {
    return (
      <div className="relative min-h-screen flex flex-col text-[#111C16] dark:text-[#EDF5EF] transition-colors">
        <SiteBackground />
        <header className="relative z-10 bg-white/90 dark:bg-[#0D1410]/90 backdrop-blur border-b border-[#E2E8E4] dark:border-[#26362C]">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center gap-2.5">
            <AgriConnectLogo />
          </div>
        </header>
        <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 py-16">
          <div className="h-64 bg-white/90 dark:bg-[#131D17] backdrop-blur border border-[#E2E8E4] dark:border-[#26362C] rounded-xl animate-pulse" />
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
        externalError={loginGateError}
        onClearExternalError={() => setLoginGateError(null)}
        language={language}
        onChangeLanguage={handleLanguageChange}
        t={t}
        onPhoneOtpVerified={handlePhoneOtpVerified}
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
    <div className="relative min-h-screen flex flex-col text-[#111C16] dark:text-[#EDF5EF] transition-colors">
      <SiteBackground />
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
          className="sticky top-16 z-20 bg-amber-50 dark:bg-amber-950/90 border-b border-amber-300 dark:border-amber-700 px-4 py-2.5 text-center text-xs font-medium text-amber-950 dark:text-amber-100"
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
        <div
          role="status"
          aria-live="polite"
          className="sticky top-16 z-30 bg-emerald-50/95 dark:bg-emerald-950/95 backdrop-blur border-b border-emerald-700/25 dark:border-emerald-700/60 px-4 py-2.5 text-center text-xs font-medium text-emerald-950 dark:text-emerald-100 shadow-sm flex flex-wrap items-center justify-center gap-3"
        >
          <span>{actionBanner}</span>
          {unreadNotificationCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setActionBanner(null);
                setShowNotificationsModal(true);
              }}
              className="px-2 py-0.5 rounded bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              View
            </button>
          )}
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <main className="relative z-10 flex-1">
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

      <footer className="relative z-10 border-t border-[#E2E8E4] dark:border-[#26362C] bg-white/90 dark:bg-[#0D1410]/90 backdrop-blur mt-12 transition-colors">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
          <div className="flex items-center gap-2">
            <AgriConnectLogo size="sm" showWordmark={false} />
            <span>villageAgriConnect — Connecting Farmers with the Services They Need</span>
          </div>
          <div className="flex items-center gap-5">
            {profile.role === 'provider' ? (
              <button
                type="button"
                onClick={() => handleNavigate('provider')}
                className="hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
              >
                {t.nav.providerHub}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNavigate('marketplace')}
                  className="hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
                >
                  {t.nav.marketplace}
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('bookings')}
                  className="hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
                >
                  {t.nav.bookings}
                </button>
              </>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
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
