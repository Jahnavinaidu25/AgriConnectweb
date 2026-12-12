import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Tractor } from 'lucide-react';
import { AdminConsoleView } from './components/AdminConsoleView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FarmerBookingsView } from './components/FarmerBookingsView';
import { LoginGateView } from './components/LoginGateView';
import { MarketplaceView } from './components/MarketplaceView';
import { NotificationsModal, ProfileModal } from './components/ProfileAndNotificationsModal';
import { ProviderHubView } from './components/ProviderHubView';
import { AppView, TopNav } from './components/TopNav';
import { DEFAULT_CATEGORIES, LOCATION_HUBS, LocationHub, SAMPLE_MARKETPLACE_SERVICES } from './data/catalog';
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
  ensureLiveServiceForBooking,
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
  fetchUserProfile,
  makeId,
  markNotificationRead,
  removeService,
  saveUserProfile,
  submitReport,
  submitReviewAtomic,
  toggleServiceAvailability,
  updateBookingStatusWithNotification,
} from './services/firestoreService';
import {
  AppNotification,
  Booking,
  BookingStatus,
  PreferredLanguage,
  PriceUnit,
  Report,
  ReportStatus,
  Review,
  ServiceCategory,
  ServiceListing,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VerificationStatus,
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

const BOOKINGS_RESET_KEY = 'agriconnect_bookings_reset_v1';

function clearAllLocalBookingsData(): void {
  try {
    const keysToCheck: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k) keysToCheck.push(k);
    }
    keysToCheck.forEach((k) => {
      if (k.startsWith('agriconnect_local_tracking_')) {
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
    return window.sessionStorage.getItem('agriconnect_otp_verified') === 'true';
  } catch {
    return false;
  }
}

function getStoredActivePhone(): string {
  try {
    return window.sessionStorage.getItem('agriconnect_active_phone') || '';
  } catch {
    return '';
  }
}

function getStoredPendingLoginRole(): UserRole | null {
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
  const [loginSelectedRole, setLoginSelectedRole] = useState<UserRole>(
    () => getStoredPendingLoginRole() ?? 'farmer',
  );
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [language, setLanguage] = useState<PreferredLanguage>(getStoredLanguage);

  const [activeView, setActiveView] = useState<AppView>('marketplace');
  const [selectedHub, setSelectedHub] = useState<LocationHub>(LOCATION_HUBS[0]);

  const [categories, setCategories] = useState<ServiceCategory[]>(DEFAULT_CATEGORIES);
  const [services, setServices] = useState<ServiceListing[]>(SAMPLE_MARKETPLACE_SERVICES);
  const [usingFallbackCatalog, setUsingFallbackCatalog] = useState(true);
  const [reviews, setReviews] = useState<Review[]>([]);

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
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const t = TRANSLATIONS[language];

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
            location: profile.location,
            district: profile.district,
            preferredLanguage: nextLang,
            businessName: profile.businessName,
            verificationStatus: profile.verificationStatus,
            serviceRadiusKm: profile.serviceRadiusKm,
            licenceNumber: profile.licenceNumber,
            email: privateInfo?.email ?? user.email ?? '',
            phone: privateInfo?.phone ?? '',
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
    setFarmerBookings(ws.bookings);
    setProviderServices(ws.services);
    setProviderBookings(ws.bookings);
    setNotifications(ws.notifications);
    const matchedHub = LOCATION_HUBS.find((h) => h.district === ws.profile.district);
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

  const loadCatalog = useCallback(async () => {
    try {
      const [dbCats, dbSvcs, dbRevs] = await Promise.all([
        fetchCategories(false),
        fetchActiveServices(),
        fetchReviews(),
      ]);
      if (dbCats.length > 0) {
        setCategories(dbCats);
      } else {
        setCategories(DEFAULT_CATEGORIES);
      }
      const localWs = activePhone ? readLocalPhoneWorkspace(activePhone) : null;
      const localSvcs = localWs?.services ?? [];
      const localIds = new Set(localSvcs.map((s) => s.id));

      if (dbSvcs.length > 0) {
        const dbIds = new Set(dbSvcs.map((s) => s.id));
        const missingStarters = SAMPLE_MARKETPLACE_SERVICES.filter(
          (starter) =>
            !dbIds.has(starter.id) &&
            !dbSvcs.some((live) => live.id.startsWith(`${starter.id}_`)),
        );
        const mergedCatalog = [...dbSvcs, ...missingStarters].filter((s) => !localIds.has(s.id));
        setServices([...localSvcs, ...mergedCatalog]);
        setUsingFallbackCatalog(missingStarters.length > 0);
      } else {
        setServices([...localSvcs, ...SAMPLE_MARKETPLACE_SERVICES.filter((s) => !localIds.has(s.id))]);
        setUsingFallbackCatalog(true);
      }

      const localRevs = localWs?.reviews ?? [];
      const localRevIds = new Set(localRevs.map((r) => r.id));
      setReviews([...localRevs, ...dbRevs.filter((r) => !localRevIds.has(r.id))]);
    } catch (err) {
      console.error('Catalog load fallback:', err);
    }
  }, [activePhone]);

  const loadUserWorkspace = useCallback(
    async (currentUser: User, adminFlag: boolean) => {
      const [{ profile: userProf, privateInfo: priv }, fBookings, pSvcs, pBookings, notifs] =
        await Promise.all([
          fetchUserProfile(currentUser.uid),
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

      setProfile(userProf);
      setPrivateInfo(priv);
      setFarmerBookings(finalFarmerBookings);
      setProviderServices(pSvcs);
      setProviderBookings(finalProviderBookings);
      setNotifications(finalNotifications);

      if (userProf) {
        const matchedHub = LOCATION_HUBS.find((h) => h.district === userProf.district);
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
    },
    [],
  );

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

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
        const existingWs = storedVerified && storedPhone ? readLocalPhoneWorkspace(storedPhone) : null;
        if (existingWs) {
          applyLocalWorkspace(existingWs);
          setActiveView(existingWs.profile.role === 'provider' ? 'provider' : 'marketplace');
        } else {
          setProfile(null);
          setPrivateInfo(null);
          setFarmerBookings([]);
          setProviderServices([]);
          setProviderBookings([]);
          setNotifications([]);
        }
        setAuthReady(true);
        return;
      }

      const adminFlag = await checkIsAdmin(
        nextUser.uid,
        nextUser.email,
        nextUser.emailVerified,
      );
      setIsAdmin(adminFlag);
      const { profile: userProf, privateInfo: userPriv } = await loadUserWorkspace(nextUser, adminFlag);
      const pendingRole = getStoredPendingLoginRole();
      try {
        window.sessionStorage.removeItem('agriconnect_pending_login_role');
      } catch {
        // ignore
      }
      if (userProf) {
        const targetRole = pendingRole ?? userProf.role;
        if (pendingRole && pendingRole !== userProf.role) {
          const updatedProfile: UserProfile = { ...userProf, role: pendingRole };
          setProfile(updatedProfile);
          void saveUserProfile({
            uid: nextUser.uid,
            existingProfile: userProf,
            displayName: userProf.displayName,
            photoUrl: userProf.photoUrl,
            role: pendingRole,
            location: userProf.location,
            district: userProf.district,
            preferredLanguage: userProf.preferredLanguage,
            businessName: userProf.businessName,
            verificationStatus: userProf.verificationStatus,
            serviceRadiusKm: userProf.serviceRadiusKm,
            licenceNumber: userProf.licenceNumber,
            email: userPriv?.email ?? nextUser.email ?? '',
            phone: userPriv?.phone ?? '',
            address: userPriv?.address ?? '',
          }).catch((err) => console.error('Failed to sync login role:', err));
        }
        setActiveView(targetRole === 'provider' ? 'provider' : 'marketplace');
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserWorkspace, applyLocalWorkspace]);

  const handleSignIn = async (selectedRole: UserRole = loginSelectedRole) => {
    setLoginSelectedRole(selectedRole);
    try {
      window.sessionStorage.setItem('agriconnect_pending_login_role', selectedRole);
    } catch {
      // ignore
    }
    await signInWithGoogle();
    setOtpVerified(true);
    try {
      window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
    } catch {
      // ignore
    }
  };

  const handlePhoneOtpVerified = async (
    verifiedPhone: string,
    selectedRole: UserRole,
  ): Promise<'entered' | 'needs_onboarding'> => {
    setLoginSelectedRole(selectedRole);
    setActivePhone(verifiedPhone);
    try {
      window.sessionStorage.setItem('agriconnect_active_phone', verifiedPhone);
      window.sessionStorage.setItem('agriconnect_pending_login_role', selectedRole);
    } catch {
      // ignore
    }

    if (user && profile) {
      setOtpVerified(true);
      try {
        window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
        window.sessionStorage.removeItem('agriconnect_pending_login_role');
      } catch {
        // ignore
      }
      const needsPhoneSync = !privateInfo?.phone || privateInfo.phone === 'Not provided';
      const needsRoleSync = profile.role !== selectedRole;
      if (needsRoleSync) {
        setProfile({ ...profile, role: selectedRole });
      }
      if (needsPhoneSync || needsRoleSync) {
        void saveUserProfile({
          uid: user.uid,
          existingProfile: profile,
          displayName: profile.displayName,
          photoUrl: profile.photoUrl,
          role: selectedRole,
          location: profile.location,
          district: profile.district,
          preferredLanguage: profile.preferredLanguage,
          businessName: profile.businessName,
          verificationStatus: profile.verificationStatus,
          serviceRadiusKm: profile.serviceRadiusKm,
          licenceNumber: profile.licenceNumber,
          email: privateInfo?.email ?? user.email ?? '',
          phone: needsPhoneSync ? verifiedPhone : (privateInfo?.phone ?? verifiedPhone),
          address: privateInfo?.address ?? '',
        }).catch((err) => console.error('Failed to sync login profile:', err));
      }
      setActiveView(selectedRole === 'provider' ? 'provider' : 'marketplace');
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
      const existingWs = readLocalPhoneWorkspace(verifiedPhone);
      if (existingWs) {
        const syncedWs: LocalPhoneWorkspace =
          existingWs.profile.role !== selectedRole
            ? {
                ...existingWs,
                profile: { ...existingWs.profile, role: selectedRole },
              }
            : existingWs;
        if (syncedWs !== existingWs) {
          writeLocalPhoneWorkspace(verifiedPhone, syncedWs);
        }
        applyLocalWorkspace(syncedWs);
        setOtpVerified(true);
        try {
          window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
          window.sessionStorage.removeItem('agriconnect_pending_login_role');
        } catch {
          // ignore
        }
        setActiveView(selectedRole === 'provider' ? 'provider' : 'marketplace');
        return 'entered';
      }
    }

    return 'needs_onboarding';
  };

  const handleSignOut = async () => {
    setOtpVerified(false);
    setActivePhone('');
    try {
      window.sessionStorage.removeItem('agriconnect_otp_verified');
      window.sessionStorage.removeItem('agriconnect_active_phone');
    } catch {
      // ignore
    }
    if (user) {
      await logOut();
    } else {
      setProfile(null);
      setPrivateInfo(null);
      setFarmerBookings([]);
      setProviderServices([]);
      setProviderBookings([]);
      setNotifications([]);
    }
    setShowProfileModal(false);
    setActiveView('marketplace');
  };

  const handleNavigate = (view: AppView) => {
    if (!profile) {
      setShowProfileModal(true);
      return;
    }
    if (view === 'admin' && !isAdmin) return;
    if (profile.role === 'provider' && (view === 'marketplace' || view === 'bookings')) {
      setActiveView('provider');
      return;
    }
    if (profile.role === 'farmer' && view === 'provider') {
      setActiveView('marketplace');
      return;
    }
    setActiveView(view);
  };

  const handleSwitchRole = useCallback(
    (nextRole: UserRole) => {
      if (!profile) {
        setShowProfileModal(true);
        return;
      }
      setActiveView(nextRole === 'provider' ? 'provider' : 'marketplace');
      if (profile.role === nextRole) return;

      const updatedProfile: UserProfile = { ...profile, role: nextRole };
      setProfile(updatedProfile);

      if (user) {
        void saveUserProfile({
          uid: user.uid,
          existingProfile: profile,
          displayName: profile.displayName,
          photoUrl: profile.photoUrl,
          role: nextRole,
          location: profile.location,
          district: profile.district,
          preferredLanguage: profile.preferredLanguage,
          businessName: profile.businessName,
          verificationStatus: profile.verificationStatus,
          serviceRadiusKm: profile.serviceRadiusKm,
          licenceNumber: profile.licenceNumber,
          email: privateInfo?.email ?? user.email ?? '',
          phone: privateInfo?.phone ?? '',
          address: privateInfo?.address ?? '',
        }).catch((err) => {
          console.error('Failed to persist dashboard switch:', err);
        });
      } else if (activePhone) {
        const ws = readLocalPhoneWorkspace(activePhone);
        if (ws) {
          writeLocalPhoneWorkspace(activePhone, { ...ws, profile: updatedProfile });
        }
      }
    },
    [user, profile, privateInfo, activePhone],
  );

  const handleSaveProfile = async (data: {
    displayName: string;
    role: UserRole;
    location: string;
    district: string;
    preferredLanguage: PreferredLanguage;
    businessName: string;
    verificationStatus: VerificationStatus;
    serviceRadiusKm: number;
    licenceNumber: string;
    phone: string;
    address: string;
  }) => {
    const isInitialOnboarding = !profile;

    if (!user) {
      const targetPhone = data.phone || activePhone || '9999999999';
      const digits = normalizePhoneDigits(targetPhone) || 'user';
      const localUid = profile?.uid || `phone_${digits}`;
      const nowIso = new Date().toISOString();
      const nextProfile: UserProfile = {
        uid: localUid,
        displayName: data.displayName || 'AgriConnect User',
        photoUrl: '',
        role: data.role,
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
        address: data.address,
        updatedAt: nowIso,
      };
      const existingWs = readLocalPhoneWorkspace(targetPhone);
      const nextWs: LocalPhoneWorkspace = {
        profile: nextProfile,
        privateInfo: nextPrivate,
        services: existingWs?.services ?? providerServices,
        bookings: existingWs?.bookings ?? farmerBookings,
        reviews: existingWs?.reviews ?? [],
        notifications: existingWs?.notifications ?? notifications,
      };
      writeLocalPhoneWorkspace(targetPhone, nextWs);
      applyLocalWorkspace(nextWs);
      setActivePhone(targetPhone);
      setOtpVerified(true);
      try {
        window.sessionStorage.setItem('agriconnect_active_phone', targetPhone);
        window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
        window.localStorage.setItem('agriconnect_lang', data.preferredLanguage);
      } catch {
        // ignore
      }
      setActiveView(data.role === 'provider' ? 'provider' : 'marketplace');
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
      role: data.role,
      location: data.location,
      district: data.district,
      preferredLanguage: data.preferredLanguage,
      businessName: data.businessName,
      verificationStatus: data.verificationStatus,
      serviceRadiusKm: data.serviceRadiusKm,
      licenceNumber: data.licenceNumber,
      email: user.email ?? '',
      phone: data.phone,
      address: data.address,
    });
    setLanguage(data.preferredLanguage);
    setOtpVerified(true);
    try {
      window.sessionStorage.setItem('agriconnect_otp_verified', 'true');
      window.localStorage.setItem('agriconnect_lang', data.preferredLanguage);
    } catch {
      // ignore
    }
    await loadUserWorkspace(user, isAdmin);
    setActiveView((prev) => {
      if (prev === 'admin' && isAdmin && !isInitialOnboarding && profile?.role === data.role) {
        return 'admin';
      }
      return data.role === 'provider' ? 'provider' : 'marketplace';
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
    quantity: number;
    notes: string;
    payNowTestMode: boolean;
  }) => {
    if (!profile) {
      setShowProfileModal(true);
      return;
    }

    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const unitPrice = Math.max(0, Number(params.service.price) || 0);
      const quantity = Math.max(0.5, Number(params.quantity) || 1);
      const totalAmount = Math.round(unitPrice * quantity);
      const newBooking: Booking = {
        id: makeId('bkg'),
        serviceId: params.service.id,
        serviceTitle: params.service.title,
        categoryName: params.service.categoryName,
        farmerId: profile.uid,
        farmerName: profile.displayName || 'Farmer',
        farmerPhone: privateInfo?.phone || wsPhone,
        providerId: params.service.providerId.startsWith('demo_provider_')
          ? profile.uid
          : params.service.providerId,
        providerName: params.service.providerName,
        scheduledDate: params.scheduledDate,
        scheduledTime: params.scheduledTime,
        serviceLocation: params.serviceLocation,
        quantity,
        priceUnit: params.service.priceUnit,
        unitPrice,
        totalAmount,
        paymentStatus: params.payNowTestMode ? 'paid_test' : 'pending',
        paymentRef: params.payNowTestMode ? 'PAID-ONLINE' : 'PAY-ON-SPOT',
        status: 'pending',
        notes: params.notes.trim(),
        hasReview: false,
        responseDeadlineAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const newNotif: AppNotification = {
        id: makeId('ntf'),
        recipientId: profile.uid,
        senderId: profile.uid,
        bookingId: newBooking.id,
        title: `New Booking: ${params.service.title}`,
        message: `${newBooking.farmerName} requested ${params.service.title} on ${params.scheduledDate} (${params.scheduledTime}).`,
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
      return;
    }

    let targetService = params.service;
    if (params.service.providerId.startsWith('demo_provider_')) {
      if (isAdmin) {
        await adminSeedCatalog(user.uid);
        targetService = { ...params.service, providerId: user.uid };
      } else {
        targetService = await ensureLiveServiceForBooking(
          params.service,
          user.uid,
          profile?.verificationStatus === 'verified',
          [...services, ...providerServices],
        );
      }
      await loadCatalog();
    }

    await createBookingWithNotification({
      service: targetService,
      farmerId: user.uid,
      farmerName: profile?.displayName || user.displayName || 'Farmer',
      farmerPhone: privateInfo?.phone || 'Not provided',
      scheduledDate: params.scheduledDate,
      scheduledTime: params.scheduledTime,
      serviceLocation: params.serviceLocation,
      quantity: params.quantity,
      notes: params.notes,
      payNowTestMode: params.payNowTestMode,
    });
    await loadUserWorkspace(user, isAdmin);
  };

  const handleCancelBooking = async (booking: Booking) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nextBookings = existingWs.bookings.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              status: 'cancelled' as BookingStatus,
              paymentStatus: b.paymentStatus === 'paid_test' ? ('refunded' as const) : b.paymentStatus,
              updatedAt: new Date().toISOString(),
            }
          : b,
      );
      const nextWs = { ...existingWs, bookings: nextBookings };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }
    await updateBookingStatusWithNotification({
      booking,
      actorUid: user.uid,
      actorRole: 'farmer',
      nextStatus: 'cancelled',
    });
    await loadUserWorkspace(user, isAdmin);
  };

  const handleSubmitReview = async (booking: Booking, rating: number, comment: string) => {
    if (!profile) return;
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
        farmerName: profile.displayName || 'Farmer',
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
    await submitReviewAtomic({
      booking,
      farmerName: profile?.displayName || user.displayName || 'Farmer',
      rating,
      comment,
    });
    await Promise.all([loadCatalog(), loadUserWorkspace(user, isAdmin)]);
  };

  const handleSaveService = async (params: {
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
  }) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const savedSvc: ServiceListing = {
        id: params.existing?.id ?? makeId('svc'),
        providerId: profile.uid,
        providerName: profile.businessName || profile.displayName || 'Provider',
        providerVerified: false,
        categoryId: params.categoryId,
        categoryName: params.categoryName,
        subcategory: params.subcategory,
        title: params.title,
        description: params.description,
        price: params.price,
        priceUnit: params.priceUnit,
        location: params.location,
        district: params.district,
        lat: params.lat,
        lng: params.lng,
        equipmentDetails: params.equipmentDetails,
        licenceInfo: params.licenceInfo,
        imageKey: params.imageKey,
        isAvailable: params.isAvailable,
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
      providerName: profile?.businessName || profile?.displayName || user.displayName || 'Provider',
      providerVerified: profile?.verificationStatus === 'verified',
      categoryId: params.categoryId,
      categoryName: params.categoryName,
      subcategory: params.subcategory,
      title: params.title,
      description: params.description,
      price: params.price,
      priceUnit: params.priceUnit,
      location: params.location,
      district: params.district,
      lat: params.lat,
      lng: params.lng,
      equipmentDetails: params.equipmentDetails,
      licenceInfo: params.licenceInfo,
      imageKey: params.imageKey,
      isAvailable: params.isAvailable,
    });
    await Promise.all([loadCatalog(), loadUserWorkspace(user, isAdmin)]);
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
    await Promise.all([loadCatalog(), loadUserWorkspace(user, isAdmin)]);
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
    await Promise.all([loadCatalog(), loadUserWorkspace(user, isAdmin)]);
  };

  const handleProviderBookingStatus = async (booking: Booking, nextStatus: BookingStatus) => {
    if (!profile) return;
    if (!user) {
      const wsPhone = activePhone || privateInfo?.phone || '9999999999';
      const existingWs = readLocalPhoneWorkspace(wsPhone);
      if (!existingWs) return;
      const nowIso = new Date().toISOString();
      const nextBookings = existingWs.bookings.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              status: nextStatus,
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
        message: `${booking.providerName} marked ${booking.serviceTitle} as ${nextStatus}.`,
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
        bookings: nextBookings,
        notifications: [statusNotif, ...existingWs.notifications],
      };
      writeLocalPhoneWorkspace(wsPhone, nextWs);
      applyLocalWorkspace(nextWs);
      return;
    }
    await updateBookingStatusWithNotification({
      booking,
      actorUid: user.uid,
      actorRole: 'provider',
      nextStatus,
    });
    await loadUserWorkspace(user, isAdmin);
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
      reporterName: profile?.displayName || user.displayName || 'Farmer',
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
    setActionBanner('14 categories and starter services published to Firestore.');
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
        key={user?.uid ?? activePhone ?? 'anon'}
        user={user}
        existingProfile={profile}
        initialPhone={privateInfo?.phone || activePhone}
        initialRole={loginSelectedRole}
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

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F7] text-[#111C16]">
      <TopNav
        activeView={activeView}
        onNavigate={handleNavigate}
        onSwitchRole={handleSwitchRole}
        user={user}
        isAuthenticated={Boolean(user || profile)}
        role={profile.role}
        isAdmin={isAdmin}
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
            onSelectHub={setSelectedHub}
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
            bookings={farmerBookings}
            services={services}
            farmerFallbackLat={selectedHub.lat}
            farmerFallbackLng={selectedHub.lng}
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
            categories={categories}
            myServices={providerServices}
            incomingBookings={providerBookings}
            onOpenProfileModal={() => setShowProfileModal(true)}
            onSaveService={handleSaveService}
            onToggleAvailability={handleToggleAvailability}
            onDeleteService={handleDeleteService}
            onUpdateBookingStatus={handleProviderBookingStatus}
          />
        ) : (
          <MarketplaceView
            user={user}
            profile={profile}
            privateInfo={privateInfo}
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
            onSelectHub={setSelectedHub}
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
        isAdmin={isAdmin}
        currentLanguage={language}
        t={t}
        bookingCount={new Set([...farmerBookings, ...providerBookings].map((b) => b.id)).size}
        onClearBookings={handleClearBookings}
        onChangeLanguage={handleLanguageChange}
        onClose={() => setShowProfileModal(false)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onSaveProfile={handleSaveProfile}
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
