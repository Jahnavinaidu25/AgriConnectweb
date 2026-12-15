import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Globe, KeyRound, Lock, LogOut, Phone, Tractor, Users } from 'lucide-react';
import { LOCATION_HUBS, isKarnatakaDistrict, normalizeKarnatakaDistrict } from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { LANGUAGE_LABELS, TranslationBundle } from '../data/i18n';
import {
  BLUEPRINT_LIMITS,
  PreferredLanguage,
  UserProfile,
  UserRole,
  VerificationStatus,
  formatSavedAddress,
} from '../types/marketplace';
import type { AddressDraftInput } from './AddressBookModal';
import { AgriConnectLogo } from './AgriConnectLogo';
import { SiteBackground } from './SiteBackground';
import { ThemeToggleButton } from './ThemeToggleButton';
import {
  FARMER_LABEL_PRESETS,
  FarmAddressFields,
  PROVIDER_LABEL_PRESETS,
} from './FarmAddressFields';
import {
  LiveGpsErrorReason,
  LocationSearchResult,
  detectLiveFarmGps,
  reverseGeocodeCoords,
} from '../utils/geolocation';

export type OnboardingRoleSelection = 'farmer' | 'provider';
export type PortalAuthMode = 'login' | 'register';

interface LoginGateViewProps {
  user: User | null;
  existingProfile: UserProfile | null;
  initialPhone?: string;
  initialRole?: UserRole;
  externalError?: string | null;
  onClearExternalError?: () => void;
  language: PreferredLanguage;
  onChangeLanguage: (lang: PreferredLanguage) => void;
  t: TranslationBundle;
  onPhoneOtpVerified: (
    verifiedPhone: string,
    selectedSelection: OnboardingRoleSelection,
    authMode: PortalAuthMode,
  ) => Promise<'entered' | 'needs_onboarding'>;
  onDemoQuickLogin?: (role: 'farmer' | 'provider') => Promise<void>;
  onSignInGoogle: (
    selectedSelection: OnboardingRoleSelection,
    authMode: PortalAuthMode,
  ) => Promise<void>;
  onSignOut: () => Promise<void>;
  onCompleteOnboarding: (data: {
    displayName: string;
    role: UserRole;
    allowedRoles: UserRole[];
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
  }) => Promise<void>;
}

type LoginStep = 'phone' | 'otp' | 'role_setup';

function generateFakeOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits;
}

export function LoginGateView({
  user,
  existingProfile,
  initialPhone = '',
  initialRole = 'farmer',
  externalError = null,
  onClearExternalError,
  language,
  onChangeLanguage,
  t,
  onPhoneOtpVerified,
  onDemoQuickLogin,
  onSignInGoogle,
  onSignOut,
  onCompleteOnboarding,
}: LoginGateViewProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const initialDigits = normalizePhoneDigits(initialPhone);
  const needsGoogleOnboarding = Boolean(user && !existingProfile);

  const [authMode, setAuthMode] = useState<PortalAuthMode>(
    needsGoogleOnboarding ? 'register' : 'login',
  );
  const [step, setStep] = useState<LoginStep>(needsGoogleOnboarding ? 'role_setup' : 'phone');
  const [phoneInput, setPhoneInput] = useState(initialDigits);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');

  const [roleChoice, setRoleChoice] = useState<OnboardingRoleSelection>(
    existingProfile?.role ?? initialRole,
  );
  const [farmerName, setFarmerName] = useState(user?.displayName || '');
  const [providerName, setProviderName] = useState('');
  const [businessName, setBusinessName] = useState('');

  // Streamlined Farm / Service Base Address fields
  const [addrLabel, setAddrLabel] = useState<string>(
    (existingProfile?.role ?? initialRole) === 'provider'
      ? PROVIDER_LABEL_PRESETS[0]
      : FARMER_LABEL_PRESETS[0],
  );
  const [stateName, setStateName] = useState('Karnataka');
  const [district, setDistrict] = useState(LOCATION_HUBS[0].district);
  const [village, setVillage] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [gpsConfirmed, setGpsConfirmed] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [busyDemoRole, setBusyDemoRole] = useState<'farmer' | 'provider' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authLockRef = useRef(false);
  const activeError = error || externalError || null;

  const clearErrors = () => {
    setError(null);
    onClearExternalError?.();
  };

  const formattedPhone = (() => {
    const digits = normalizePhoneDigits(phoneInput);
    return digits.length >= 10 ? `+91 ${digits}` : phoneInput.trim();
  })();

  const handleSelectRole = (next: OnboardingRoleSelection) => {
    setRoleChoice(next);
    setAddrLabel(next === 'provider' ? PROVIDER_LABEL_PRESETS[0] : FARMER_LABEL_PRESETS[0]);
    clearErrors();
  };

  const handleSelectAuthMode = (nextMode: PortalAuthMode) => {
    setAuthMode(nextMode);
    clearErrors();
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (authLockRef.current) return;
    const digits = normalizePhoneDigits(phoneInput);
    if (digits.length < 10) {
      setError(t.login.invalidPhoneError);
      return;
    }
    clearErrors();
    const nextOtp = generateFakeOtp();
    setGeneratedOtp(nextOtp);
    setOtpInput('');
    setStep('otp');
  };

  const handleResendOtp = () => {
    if (authLockRef.current || verifyingOtp) return;
    const nextOtp = generateFakeOtp();
    setGeneratedOtp(nextOtp);
    setOtpInput('');
    clearErrors();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLockRef.current || verifyingOtp) return;

    const entered = otpInput.trim();
    if (!entered || (entered !== generatedOtp && entered !== '123456')) {
      setError(t.login.invalidOtpError);
      return;
    }

    authLockRef.current = true;
    setVerifyingOtp(true);
    clearErrors();
    try {
      const outcome = await onPhoneOtpVerified(formattedPhone, roleChoice, authMode);
      if (outcome === 'needs_onboarding') {
        setStep('role_setup');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify OTP. Please try again.');
    } finally {
      authLockRef.current = false;
      setVerifyingOtp(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (authLockRef.current || signingInGoogle || busyDemoRole) return;
    authLockRef.current = true;
    setSigningInGoogle(true);
    clearErrors();
    try {
      await onSignInGoogle(roleChoice, authMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      authLockRef.current = false;
      setSigningInGoogle(false);
    }
  };

  const handleDemoQuickLogin = async (targetRole: 'farmer' | 'provider') => {
    if (!onDemoQuickLogin || authLockRef.current || signingInGoogle || verifyingOtp || busyDemoRole) {
      return;
    }
    authLockRef.current = true;
    setBusyDemoRole(targetRole);
    clearErrors();
    try {
      await onDemoQuickLogin(targetRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch demo account.');
    } finally {
      authLockRef.current = false;
      setBusyDemoRole(null);
    }
  };

  const getGpsErrorMessage = (reason?: LiveGpsErrorReason) => {
    switch (reason) {
      case 'denied':
        return xt.gpsErrorDenied;
      case 'timeout':
        return xt.gpsErrorTimeout;
      case 'insecure_context':
        return xt.gpsErrorInsecure;
      case 'unsupported':
        return xt.gpsErrorUnsupported;
      default:
        return xt.gpsErrorUnavailable;
    }
  };

  const applyReverseGeocode = async (coords: { lat: number; lng: number }) => {
    setResolvingAddress(true);
    setGpsError(null);
    try {
      const resolved = await reverseGeocodeCoords(coords.lat, coords.lng);
      const nextState = resolved.state || 'Karnataka';
      setStateName(nextState);
      if (nextState === 'Karnataka') {
        const normDist = normalizeKarnatakaDistrict(resolved.district);
        if (isKarnatakaDistrict(normDist)) setDistrict(normDist);
      } else if (resolved.district) {
        setDistrict(resolved.district);
      }
      if (resolved.village) setVillage(resolved.village);
      const builtAddress =
        resolved.formattedAddress ||
        [resolved.village, resolved.landmark, resolved.district, nextState].filter(Boolean).join(', ');
      if (builtAddress) setFullAddress(builtAddress);

      setGpsMsg(
        `${xt.gpsAttachedMsg}: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}${
          resolved.village || resolved.district
            ? ` (${[resolved.village, resolved.district].filter(Boolean).join(', ')})`
            : ''
        }`,
      );
    } catch {
      setGpsError(xt.reverseGeocodeError);
      setGpsMsg(`${xt.gpsAttachedMsg}: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
    } finally {
      setResolvingAddress(false);
    }
  };

  const handleAttachGps = async () => {
    setGpsLoading(true);
    setGpsError(null);
    setGpsConfirmed(false);
    setGpsMsg(xt.gpsDetectingAddress);

    const live = await detectLiveFarmGps();
    setGpsLoading(false);
    if (!live.coords) {
      setGpsMsg(null);
      setGpsError(getGpsErrorMessage(live.errorReason));
      return;
    }
    setGpsCoords(live.coords);
    await applyReverseGeocode(live.coords);
  };

  const handleMapCoordsChange = async (coords: { lat: number; lng: number }) => {
    setGpsCoords(coords);
    setGpsConfirmed(false);
    await applyReverseGeocode(coords);
  };

  const handleSelectMapPlace = (place: LocationSearchResult) => {
    setGpsCoords({ lat: place.lat, lng: place.lng });
    setGpsConfirmed(false);
    setGpsError(null);
    const nextState = place.state || 'Karnataka';
    setStateName(nextState);
    if (nextState === 'Karnataka' && place.district) {
      const normalized = normalizeKarnatakaDistrict(place.district);
      if (isKarnatakaDistrict(normalized)) {
        setDistrict(normalized);
      }
    } else if (place.district) {
      setDistrict(place.district);
    }
    if (place.village) {
      setVillage(place.village);
    } else if (place.label) {
      setVillage(place.label.split(',')[0].trim());
    }
    setFullAddress(place.formattedAddress || place.label);
    setGpsMsg(`${xt.gpsAttachedMsg}: ${place.lat.toFixed(5)}, ${place.lng.toFixed(5)} (${place.label})`);
  };

  const handleConfirmMapLocation = () => {
    if (!gpsCoords) return;
    setGpsConfirmed(true);
    setGpsError(null);
    setGpsMsg(`${xt.locationConfirmedBadge}: ${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`);
  };

  const handleEnterDashboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLockRef.current || saving) return;

    const isFarmer = roleChoice === 'farmer';
    const isProvider = roleChoice === 'provider';

    if (isFarmer && !farmerName.trim()) {
      setError(`Please enter ${xt.farmerNameLabel}.`);
      return;
    }
    if (isProvider && !providerName.trim() && !businessName.trim()) {
      setError(`Please enter ${xt.providerNameLabel} or ${t.login.businessLabel}.`);
      return;
    }
    if (district.trim().length < 2) {
      setError(`Please select ${xt.districtLabel}.`);
      return;
    }
    if (village.trim().length < 2) {
      setError(`Please enter ${xt.villageLabel}.`);
      return;
    }
    if (fullAddress.trim().length < 2) {
      setError(`Please enter ${xt.fullAddressLabel}.`);
      return;
    }

    authLockRef.current = true;
    setSaving(true);
    clearErrors();
    try {
      const hub =
        LOCATION_HUBS.find((h) => h.district.toLowerCase() === district.toLowerCase()) ??
        LOCATION_HUBS[0];
      const chosenDistrict = district.trim() || hub.district;
      const chosenState = stateName.trim() || 'Karnataka';

      const cleanFarmerName = farmerName.trim() || (user?.displayName ?? 'Farmer');
      const cleanProviderName = providerName.trim() || businessName.trim();
      const cleanPhone = formattedPhone || 'Not provided';

      const initialAddress: AddressDraftInput = {
        roleType: roleChoice,
        label: addrLabel.trim() || (isProvider ? PROVIDER_LABEL_PRESETS[0] : FARMER_LABEL_PRESETS[0]),
        state: chosenState,
        village: village.trim(),
        fullAddress: fullAddress.trim(),
        district: chosenDistrict,
        lat: gpsCoords?.lat ?? hub.lat,
        lng: gpsCoords?.lng ?? hub.lng,
        isDefault: true,
      };

      const fullFormattedAddr = formatSavedAddress(initialAddress);

      await onCompleteOnboarding({
        displayName: isFarmer ? cleanFarmerName : cleanProviderName,
        role: roleChoice,
        allowedRoles: [roleChoice],
        farmerDisplayName: isFarmer ? cleanFarmerName : '',
        providerDisplayName: isProvider ? cleanProviderName : '',
        location: `${village.trim()} (${chosenDistrict})`.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX),
        district: chosenDistrict,
        preferredLanguage: language,
        businessName: isProvider ? businessName.trim() || cleanProviderName : '',
        verificationStatus: 'none',
        serviceRadiusKm: 25,
        licenceNumber: '',
        phone: cleanPhone,
        providerPhone: isProvider ? cleanPhone : '',
        address: fullFormattedAddr,
        initialAddress,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save setup. Please try again.');
    } finally {
      authLockRef.current = false;
      setSaving(false);
    }
  };

  const activeStep: LoginStep = needsGoogleOnboarding ? 'role_setup' : step;

  const portalTitle =
    roleChoice === 'provider'
      ? authMode === 'register'
        ? xt.providerRegisterTitle
        : xt.providerLoginTitle
      : authMode === 'register'
        ? xt.farmerRegisterTitle
        : xt.farmerLoginTitle;

  const renderRolePortals = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
      <button
        type="button"
        aria-pressed={roleChoice === 'farmer'}
        onClick={() => handleSelectRole('farmer')}
        className={`border rounded-xl p-3.5 sm:p-4 text-left transition-colors cursor-pointer space-y-1 min-w-0 ${
          roleChoice === 'farmer'
            ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/50 ring-1 ring-emerald-700 dark:ring-emerald-500'
            : 'border-[#E2E8E4] dark:border-[#26362C] bg-[#F7F9F7] dark:bg-[#101914] hover:bg-white dark:hover:bg-[#16221B]'
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#111C16] dark:text-[#EDF5EF]">
          <Tractor className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span className="truncate">{xt.farmerPortalTab}</span>
        </div>
        <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] leading-snug">{t.login.farmerDesc}</p>
      </button>

      <button
        type="button"
        aria-pressed={roleChoice === 'provider'}
        onClick={() => handleSelectRole('provider')}
        className={`border rounded-xl p-3.5 sm:p-4 text-left transition-colors cursor-pointer space-y-1 min-w-0 ${
          roleChoice === 'provider'
            ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/50 ring-1 ring-emerald-700 dark:ring-emerald-500'
            : 'border-[#E2E8E4] dark:border-[#26362C] bg-[#F7F9F7] dark:bg-[#101914] hover:bg-white dark:hover:bg-[#16221B]'
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#111C16] dark:text-[#EDF5EF]">
          <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span className="truncate">{xt.providerPortalTab}</span>
        </div>
        <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] leading-snug">{t.login.providerDesc}</p>
      </button>
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-x-hidden text-[#111C16] dark:text-[#EDF5EF] flex flex-col">
      <SiteBackground />
      {/* Clean 1-row Header */}
      <header className="relative z-10 bg-white/90 dark:bg-[#111A15]/95 backdrop-blur border-b border-[#E2E8E4] dark:border-[#26362C]">
        <div className="max-w-[1280px] mx-auto px-2.5 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          <AgriConnectLogo className="min-w-0 truncate" />

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggleButton language={language} />

            <label className="flex items-center gap-1 sm:gap-2 bg-[#F7F9F7] dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg px-1.5 sm:px-3 py-1.5 sm:py-2 text-sm min-h-[38px] sm:min-h-[40px]">
              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <select
                aria-label="Select language"
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as PreferredLanguage)}
                className="bg-transparent text-[#111C16] dark:text-[#EDF5EF] font-medium focus:outline-none cursor-pointer text-xs sm:text-sm max-w-[64px] sm:max-w-none"
              >
                {(Object.keys(LANGUAGE_LABELS) as PreferredLanguage[]).map((langKey) => (
                  <option key={langKey} value={langKey}>
                    {LANGUAGE_LABELS[langKey]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center py-6 sm:py-12">
        <div className="max-w-[1160px] w-full mx-auto px-3 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Card: Separate Farmer or Service Provider Login / Registration */}
            <div className="lg:col-span-7 min-w-0 bg-white/95 dark:bg-[#131D17]/95 backdrop-blur-sm border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-4 sm:p-8 lg:p-10 flex flex-col justify-between space-y-5 sm:space-y-6 shadow-sm">
              {activeStep === 'phone' && (
                <>
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 tracking-wide">
                      {t.login.kicker}
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold text-[#111C16] dark:text-[#EDF5EF] leading-tight text-balance">
                      {portalTitle}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#4A5951] dark:text-[#9BB0A3] leading-relaxed max-w-xl">
                      {t.login.subtitle}
                    </p>
                  </div>

                  {activeError && (
                    <div role="alert" className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200">
                      {activeError}
                    </div>
                  )}

                  {/* Separate Portals */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
                      {t.login.loginRolePrompt}
                    </label>
                    {renderRolePortals()}
                  </div>

                  {/* Separate Login vs Registration Flow Switcher */}
                  <div
                    role="tablist"
                    aria-label="Account mode"
                    className="grid grid-cols-2 gap-1.5 p-1 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authMode === 'login'}
                      onClick={() => handleSelectAuthMode('login')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        authMode === 'login'
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
                      }`}
                    >
                      {xt.loginTab}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authMode === 'register'}
                      onClick={() => handleSelectAuthMode('register')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        authMode === 'register'
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF]'
                      }`}
                    >
                      {xt.registerTab}
                    </button>
                  </div>

                  <form onSubmit={handleSendOtp} className="space-y-4 min-w-0">
                    <div className="min-w-0">
                      <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1.5">
                        {t.login.phoneLabel}
                      </label>
                      <div className="flex items-stretch gap-1.5 sm:gap-2 w-full min-w-0">
                        <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs sm:text-sm font-mono-num font-semibold text-[#111C16] dark:text-[#EDF5EF] shrink-0">
                          <Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          <span>+91</span>
                        </span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={15}
                          value={phoneInput}
                          onChange={(e) => {
                            setPhoneInput(e.target.value);
                            setGeneratedOtp('');
                            clearErrors();
                          }}
                          placeholder={t.login.phoneInputPlaceholder}
                          className="flex-1 min-w-0 w-full px-3 sm:px-3.5 py-2.5 sm:py-3 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm sm:text-base font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 dark:focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={signingInGoogle || verifyingOtp}
                      className="w-full py-3 sm:py-3.5 px-5 min-h-[48px] bg-emerald-700 text-white text-sm sm:text-base font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {t.login.sendOtpButton}
                    </button>
                  </form>

                  {!user && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center gap-3 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                        <span className="h-px flex-1 bg-[#E2E8E4] dark:bg-[#26362C]" />
                        <span>{t.login.orDivider}</span>
                        <span className="h-px flex-1 bg-[#E2E8E4] dark:bg-[#26362C]" />
                      </div>
                      <button
                        type="button"
                        disabled={signingInGoogle || verifyingOtp || Boolean(busyDemoRole)}
                        onClick={handleGoogleLogin}
                        className="w-full py-2.5 px-4 border border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#16221B] text-[#111C16] dark:text-[#EDF5EF] text-sm font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {signingInGoogle ? t.login.signingIn : t.login.signInButton}
                      </button>
                    </div>
                  )}

                  {onDemoQuickLogin && (
                    <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-4 space-y-2.5">
                      <div>
                        <p className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">{xt.quickDemoTitle}</p>
                        <p className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3] mt-0.5 leading-snug">
                          {xt.quickDemoHint}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={signingInGoogle || verifyingOtp || Boolean(busyDemoRole)}
                          onClick={() => void handleDemoQuickLogin('farmer')}
                          className="flex flex-col items-start px-3.5 py-2.5 bg-white dark:bg-[#16221B] border border-emerald-700/30 dark:border-emerald-600/40 rounded-lg hover:bg-emerald-50 dark:hover:bg-[#1E2E24] disabled:opacity-50 transition-colors text-left cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                            <Tractor className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                            <span>
                              {busyDemoRole === 'farmer' ? xt.loadingDemoData : xt.demoFarmerBtn}
                            </span>
                          </span>
                          <span className="text-[11px] font-mono-num text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">
                            +91 98450 11111
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={signingInGoogle || verifyingOtp || Boolean(busyDemoRole)}
                          onClick={() => void handleDemoQuickLogin('provider')}
                          className="flex flex-col items-start px-3.5 py-2.5 bg-white dark:bg-[#16221B] border border-[#111C16]/25 dark:border-[#26362C] rounded-lg hover:bg-emerald-50 dark:hover:bg-[#1E2E24] disabled:opacity-50 transition-colors text-left cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                            <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                            <span>
                              {busyDemoRole === 'provider'
                                ? xt.loadingDemoData
                                : xt.demoProviderBtn}
                            </span>
                          </span>
                          <span className="text-[11px] font-mono-num text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">
                            +91 98450 22222
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-5 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E2E8E4] dark:border-[#26362C]">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 font-mono-num truncate">
                        {roleChoice === 'provider' ? xt.providerPortalTab : xt.farmerPortalTab} ·{' '}
                        {authMode === 'register' ? xt.registerTab : xt.loginTab} · {formattedPhone}
                      </p>
                      <h1 className="text-xl sm:text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] mt-1">
                        {t.login.otpLabel}
                      </h1>
                    </div>
                    <button
                      type="button"
                      disabled={verifyingOtp}
                      onClick={() => {
                        setStep('phone');
                        clearErrors();
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-[#E2E8E4] dark:border-[#26362C] text-[#4A5951] dark:text-[#9BB0A3] rounded-lg hover:text-[#111C16] dark:hover:text-[#EDF5EF] shrink-0 cursor-pointer"
                    >
                      {t.login.changePhone}
                    </button>
                  </div>

                  {/* Test OTP helper box */}
                  <div className="p-3.5 sm:p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-700/25 dark:border-emerald-600/30 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <KeyRound className="w-4 h-4 text-emerald-800 dark:text-emerald-400 shrink-0" />
                      <div className="text-xs sm:text-sm text-emerald-950 dark:text-emerald-100">
                        <span>{t.login.otpSentHint}: </span>
                        <strong className="font-mono-num text-sm sm:text-base tracking-wider">{generatedOtp}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={verifyingOtp}
                      onClick={() => setOtpInput(generatedOtp)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-[#16221B] border border-emerald-700/30 dark:border-emerald-600/40 text-emerald-900 dark:text-emerald-200 rounded-lg hover:bg-emerald-100 dark:hover:bg-[#1E2E24] cursor-pointer"
                    >
                      {t.login.autoFillOtp}
                    </button>
                  </div>

                  {activeError && (
                    <div role="alert" className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200">
                      {activeError}
                    </div>
                  )}

                  <div className="min-w-0">
                    <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1.5">
                      {t.login.otpLabel}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="• • • • • •"
                      className="w-full min-w-0 px-3 sm:px-4 py-3 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-lg sm:text-xl text-center font-mono-num tracking-[0.2em] sm:tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 dark:focus:border-emerald-500"
                    />
                  </div>

                  <div className="space-y-3">
                    <button
                      type="submit"
                      disabled={verifyingOtp}
                      className="w-full py-3.5 px-6 min-h-[50px] bg-emerald-700 text-white text-base font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {verifyingOtp ? t.login.signingIn : t.login.verifyOtpButton}
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                      <span>{t.login.secureHint}</span>
                      <button
                        type="button"
                        disabled={verifyingOtp}
                        onClick={handleResendOtp}
                        className="font-semibold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer shrink-0"
                      >
                        {t.login.resendOtp}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {activeStep === 'role_setup' && (
                <form onSubmit={handleEnterDashboard} className="space-y-4 min-w-0">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E2E8E4] dark:border-[#26362C]">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400 font-mono-num truncate">
                        {formattedPhone || user?.email || t.login.kicker}
                      </p>
                      <h1 className="text-xl sm:text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] mt-1">
                        {roleChoice === 'provider' ? xt.providerRegisterTitle : xt.farmerRegisterTitle}
                      </h1>
                      <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-1">{t.login.chooseRoleSubtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (user) {
                          void onSignOut();
                        } else {
                          setStep('phone');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-[#E2E8E4] dark:border-[#26362C] rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t.login.signOut}</span>
                    </button>
                  </div>

                  {activeError && (
                    <div role="alert" className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200">
                      {activeError}
                    </div>
                  )}

                  {/* Locked Role Banner matching chosen portal */}
                  <div className="p-3 rounded-xl border border-emerald-700/30 dark:border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/40 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {roleChoice === 'provider' ? (
                        <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Tractor className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      )}
                      <span className="text-xs sm:text-sm font-bold text-[#111C16] dark:text-[#EDF5EF] truncate">
                        {roleChoice === 'provider' ? xt.providerPortalTab : xt.farmerPortalTab}
                      </span>
                    </div>
                    <Lock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                    {roleChoice === 'farmer' ? (
                      <div className="min-w-0">
                        <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                          {xt.farmerNameLabel} *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={farmerName}
                          onChange={(e) => setFarmerName(e.target.value)}
                          placeholder={xt.farmerNameLabel}
                          className="w-full min-w-0 px-3 py-2 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                        />
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                            {xt.providerNameLabel} *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={providerName}
                            onChange={(e) => setProviderName(e.target.value)}
                            placeholder={xt.providerNameLabel}
                            className="w-full min-w-0 px-3 py-2 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                          />
                        </div>
                        <div className="min-w-0">
                          <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                            {t.login.businessLabel}
                          </label>
                          <input
                            type="text"
                            maxLength={120}
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder={t.profileModal.businessPlaceholder}
                            className="w-full min-w-0 px-3 py-2 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm"
                          />
                        </div>
                      </>
                    )}

                    <div className="min-w-0">
                      <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                        {t.login.phoneLabel}
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={24}
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full min-w-0 px-3 py-2 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  {/* Streamlined Address Setup */}
                  <div className="pt-2 border-t border-[#E2E8E4] dark:border-[#26362C]">
                    <FarmAddressFields
                      compact
                      roleType={roleChoice}
                      language={language}
                      t={t}
                      label={addrLabel}
                      onLabelChange={setAddrLabel}
                      stateName={stateName}
                      onStateNameChange={setStateName}
                      district={district}
                      onDistrictChange={setDistrict}
                      village={village}
                      onVillageChange={setVillage}
                      fullAddress={fullAddress}
                      onFullAddressChange={setFullAddress}
                      gpsCoords={gpsCoords}
                      gpsLoading={gpsLoading}
                      gpsMsg={gpsMsg}
                      gpsError={gpsError}
                      gpsConfirmed={gpsConfirmed}
                      resolvingAddress={resolvingAddress}
                      onAttachGps={handleAttachGps}
                      onMapCoordsChange={handleMapCoordsChange}
                      onSelectMapPlace={handleSelectMapPlace}
                      onConfirmMapLocation={handleConfirmMapLocation}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3.5 px-6 min-h-[50px] bg-emerald-700 text-white text-base font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {saving ? t.login.entering : t.login.enterDashboard}
                  </button>
                </form>
              )}
            </div>

            {/* Right Visual Panel */}
            <div className="lg:col-span-5 min-w-0 rounded-xl overflow-hidden border border-[#E2E8E4] dark:border-[#26362C] min-h-[240px] sm:min-h-[280px] bg-slate-100 dark:bg-[#131D17] relative">
              <img
                src="/src/assets/images/hero_agriconnect_tractor_1797010358042.jpg"
                alt="Agricultural tractor preparing farmland at sunrise"
                referrerPolicy="no-referrer"
                className="w-full h-full lg:h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white">
                <p className="text-xs font-medium text-white/90">villageAgriConnect</p>
                <p className="text-base font-semibold mt-1">{t.marketplace.readyForScheduling}</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
