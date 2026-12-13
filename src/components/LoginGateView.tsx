import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Globe, KeyRound, LogOut, Phone, Tractor, Users } from 'lucide-react';
import { LOCATION_HUBS } from '../data/catalog';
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
import {
  FARMER_LABEL_PRESETS,
  FarmAddressFields,
  PROVIDER_LABEL_PRESETS,
  combineLandAreaNote,
} from './FarmAddressFields';
import { detectDeviceLocation } from '../utils/geolocation';

export type OnboardingRoleSelection = 'farmer' | 'provider';

interface LoginGateViewProps {
  user: User | null;
  existingProfile: UserProfile | null;
  initialPhone?: string;
  initialRole?: UserRole;
  language: PreferredLanguage;
  onChangeLanguage: (lang: PreferredLanguage) => void;
  t: TranslationBundle;
  onPhoneOtpVerified: (
    verifiedPhone: string,
    selectedSelection: OnboardingRoleSelection,
  ) => Promise<'entered' | 'needs_onboarding'>;
  onDemoQuickLogin?: (role: 'farmer' | 'provider') => Promise<void>;
  onSignInGoogle: (selectedSelection: OnboardingRoleSelection) => Promise<void>;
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

  // Structured Modern Delivery-Style Farm / Service Base Address fields
  const [addrLabel, setAddrLabel] = useState<string>(
    (existingProfile?.role ?? initialRole) === 'provider'
      ? PROVIDER_LABEL_PRESETS[0]
      : FARMER_LABEL_PRESETS[0],
  );
  const [surveyOrHouseNo, setSurveyOrHouseNo] = useState('');
  const [village, setVillage] = useState('');
  const [taluk, setTaluk] = useState('');
  const [district, setDistrict] = useState(LOCATION_HUBS[0].district);
  const [pincode, setPincode] = useState('');
  const [landmark, setLandmark] = useState('');
  const [landAcres, setLandAcres] = useState('');
  const [landCropAccess, setLandCropAccess] = useState('');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);

  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [busyDemoRole, setBusyDemoRole] = useState<'farmer' | 'provider' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authLockRef = useRef(false);

  const formattedPhone = (() => {
    const digits = normalizePhoneDigits(phoneInput);
    return digits.length >= 10 ? `+91 ${digits}` : phoneInput.trim();
  })();

  const handleSelectRole = (next: OnboardingRoleSelection) => {
    setRoleChoice(next);
    setAddrLabel(next === 'provider' ? PROVIDER_LABEL_PRESETS[0] : FARMER_LABEL_PRESETS[0]);
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (authLockRef.current) return;
    const digits = normalizePhoneDigits(phoneInput);
    if (digits.length < 10) {
      setError(t.login.invalidPhoneError);
      return;
    }
    setError(null);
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
    setError(null);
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
    setError(null);
    try {
      const outcome = await onPhoneOtpVerified(formattedPhone, roleChoice);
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
    setError(null);
    try {
      await onSignInGoogle(roleChoice);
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
    setError(null);
    try {
      await onDemoQuickLogin(targetRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch demo account.');
    } finally {
      authLockRef.current = false;
      setBusyDemoRole(null);
    }
  };

  const handleAttachGps = async () => {
    setGpsLoading(true);
    setGpsMsg(xt.gpsDetecting);
    const matchedHub =
      LOCATION_HUBS.find((h) => h.district.toLowerCase() === district.toLowerCase()) ??
      LOCATION_HUBS[0];
    const result = await detectDeviceLocation({ lat: matchedHub.lat, lng: matchedHub.lng });
    setGpsLoading(false);
    if (result.coords) {
      setGpsCoords(result.coords);
      if (result.source === 'gps') {
        setGpsMsg(
          `${xt.gpsAttachedMsg}: ${result.coords.lat.toFixed(4)}, ${result.coords.lng.toFixed(4)}`,
        );
      } else if (result.source === 'network') {
        setGpsMsg(
          `${xt.gpsApproximateMsg}${result.cityHint ? ` (${result.cityHint})` : ''}: ${result.coords.lat.toFixed(4)}, ${result.coords.lng.toFixed(4)}`,
        );
      } else {
        setGpsMsg(xt.gpsHubFallbackMsg);
      }
    } else {
      setGpsMsg(xt.gpsDeniedHint);
    }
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
    if (village.trim().length < 2) {
      setError(`Please enter ${xt.villageLabel}.`);
      return;
    }

    authLockRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const hub =
        LOCATION_HUBS.find((h) => h.district.toLowerCase() === district.toLowerCase()) ??
        LOCATION_HUBS[0];

      const cleanFarmerName = farmerName.trim() || (user?.displayName ?? 'Farmer');
      const cleanProviderName = providerName.trim() || businessName.trim();
      const cleanPhone = formattedPhone || 'Not provided';

      const initialAddress: AddressDraftInput = {
        roleType: roleChoice,
        label: addrLabel.trim() || (isProvider ? PROVIDER_LABEL_PRESETS[0] : FARMER_LABEL_PRESETS[0]),
        surveyOrHouseNo: surveyOrHouseNo.trim(),
        village: village.trim(),
        taluk: taluk.trim(),
        district: hub.district,
        pincode: pincode.trim(),
        landmark: landmark.trim(),
        landAreaNote: isFarmer ? combineLandAreaNote(landAcres, landCropAccess) : '',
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
        location: `${village.trim()} (${hub.name})`.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX),
        district: hub.district,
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

  const renderRoleCards = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <button
        type="button"
        aria-pressed={roleChoice === 'farmer'}
        onClick={() => handleSelectRole('farmer')}
        className={`border rounded-xl p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
          roleChoice === 'farmer'
            ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
            : 'border-[#E2E8E4] bg-[#F7F9F7] hover:bg-white'
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#111C16]">
          <Tractor className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{t.login.farmerTitle}</span>
        </div>
        <p className="text-xs text-[#4A5951] leading-snug">{t.login.farmerDesc}</p>
      </button>

      <button
        type="button"
        aria-pressed={roleChoice === 'provider'}
        onClick={() => handleSelectRole('provider')}
        className={`border rounded-xl p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
          roleChoice === 'provider'
            ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
            : 'border-[#E2E8E4] bg-[#F7F9F7] hover:bg-white'
        }`}
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#111C16]">
          <Users className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{t.login.providerTitle}</span>
        </div>
        <p className="text-xs text-[#4A5951] leading-snug">{t.login.providerDesc}</p>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F9F7] text-[#111C16] flex flex-col">
      {/* Clean 1-row Header */}
      <header className="bg-white border-b border-[#E2E8E4]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#111C16] font-display whitespace-nowrap shrink-0">
            <span className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Tractor className="w-4 h-4" />
            </span>
            <span>AgriConnect</span>
          </div>

          <label className="flex items-center gap-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg px-3 py-2 text-sm min-h-[42px]">
            <Globe className="w-4 h-4 text-emerald-700 shrink-0" />
            <select
              aria-label="Select language"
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
        </div>
      </header>

      <main className="flex-1 flex items-center py-8 sm:py-12">
        <div className="max-w-[1160px] w-full mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Card: Separate Farmer or Service Provider Login + Address Onboarding */}
            <div className="lg:col-span-7 bg-white border border-[#E2E8E4] rounded-xl p-6 sm:p-10 flex flex-col justify-between space-y-6">
              {activeStep === 'phone' && (
                <>
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-emerald-800 tracking-wide">
                      {t.login.kicker}
                    </p>
                    <h1 className="text-2xl sm:text-4xl font-bold text-[#111C16] leading-tight text-balance">
                      {t.login.headline}
                    </h1>
                    <p className="text-sm sm:text-base text-[#4A5951] leading-relaxed max-w-xl">
                      {t.login.subtitle}
                    </p>
                  </div>

                  {error && (
                    <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                      {error}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#111C16]">
                      {t.login.loginRolePrompt}
                    </label>
                    {renderRoleCards()}
                  </div>

                  <form onSubmit={handleSendOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#111C16] mb-1.5">
                        {t.login.phoneLabel}
                      </label>
                      <div className="flex items-stretch gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm font-mono-num font-semibold text-[#111C16] shrink-0">
                          <Phone className="w-3.5 h-3.5 text-emerald-700" />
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
                            setError(null);
                          }}
                          placeholder={t.login.phoneInputPlaceholder}
                          className="flex-1 px-3.5 py-3 border border-[#E2E8E4] rounded-lg text-base font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={signingInGoogle || verifyingOtp}
                      className="w-full py-3.5 px-6 min-h-[50px] bg-emerald-700 text-white text-base font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {t.login.sendOtpButton}
                    </button>
                  </form>

                  {!user && (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center gap-3 text-xs text-[#4A5951]">
                        <span className="h-px flex-1 bg-[#E2E8E4]" />
                        <span>{t.login.orDivider}</span>
                        <span className="h-px flex-1 bg-[#E2E8E4]" />
                      </div>
                      <button
                        type="button"
                        disabled={signingInGoogle || verifyingOtp || Boolean(busyDemoRole)}
                        onClick={handleGoogleLogin}
                        className="w-full py-2.5 px-4 border border-[#E2E8E4] bg-white text-[#111C16] text-sm font-medium rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {signingInGoogle ? t.login.signingIn : t.login.signInButton}
                      </button>
                    </div>
                  )}

                  {onDemoQuickLogin && (
                    <div className="bg-[#F7F9F7] border border-[#E2E8E4] rounded-xl p-4 space-y-2.5">
                      <div>
                        <p className="text-xs font-bold text-[#111C16]">{xt.quickDemoTitle}</p>
                        <p className="text-[11px] text-[#4A5951] mt-0.5 leading-snug">
                          {xt.quickDemoHint}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={signingInGoogle || verifyingOtp || Boolean(busyDemoRole)}
                          onClick={() => void handleDemoQuickLogin('farmer')}
                          className="flex flex-col items-start px-3.5 py-2.5 bg-white border border-emerald-700/30 rounded-lg hover:bg-emerald-50 disabled:opacity-50 transition-colors text-left cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                            <Tractor className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span>
                              {busyDemoRole === 'farmer' ? xt.loadingDemoData : xt.demoFarmerBtn}
                            </span>
                          </span>
                          <span className="text-[11px] font-mono-num text-[#4A5951] mt-0.5">
                            +91 98450 11111
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={signingInGoogle || verifyingOtp || Boolean(busyDemoRole)}
                          onClick={() => void handleDemoQuickLogin('provider')}
                          className="flex flex-col items-start px-3.5 py-2.5 bg-white border border-[#111C16]/25 rounded-lg hover:bg-emerald-50 disabled:opacity-50 transition-colors text-left cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111C16]">
                            <Users className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span>
                              {busyDemoRole === 'provider'
                                ? xt.loadingDemoData
                                : xt.demoProviderBtn}
                            </span>
                          </span>
                          <span className="text-[11px] font-mono-num text-[#4A5951] mt-0.5">
                            +91 98450 22222
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {activeStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E8E4]">
                    <div>
                      <p className="text-xs font-semibold text-emerald-800 font-mono-num">
                        {roleChoice === 'provider' ? t.login.providerTitle : t.login.farmerTitle} ·{' '}
                        {formattedPhone}
                      </p>
                      <h1 className="text-2xl font-bold text-[#111C16] mt-1">{t.login.otpLabel}</h1>
                    </div>
                    <button
                      type="button"
                      disabled={verifyingOtp}
                      onClick={() => {
                        setStep('phone');
                        setError(null);
                      }}
                      className="px-3 py-1.5 text-xs font-medium border border-[#E2E8E4] text-[#4A5951] rounded-lg hover:text-[#111C16] shrink-0 cursor-pointer"
                    >
                      {t.login.changePhone}
                    </button>
                  </div>

                  {/* Test OTP helper box */}
                  <div className="p-4 bg-emerald-50 border border-emerald-700/25 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="w-4 h-4 text-emerald-800 shrink-0" />
                      <div className="text-sm text-emerald-950">
                        <span>{t.login.otpSentHint}: </span>
                        <strong className="font-mono-num text-base tracking-wider">{generatedOtp}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={verifyingOtp}
                      onClick={() => setOtpInput(generatedOtp)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white border border-emerald-700/30 text-emerald-900 rounded-lg hover:bg-emerald-100 cursor-pointer"
                    >
                      {t.login.autoFillOtp}
                    </button>
                  </div>

                  {error && (
                    <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                      {error}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#111C16] mb-1.5">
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
                      className="w-full px-4 py-3 border border-[#E2E8E4] rounded-lg text-xl text-center font-mono-num tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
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

                    <div className="flex items-center justify-between text-xs text-[#4A5951]">
                      <span>{t.login.secureHint}</span>
                      <button
                        type="button"
                        disabled={verifyingOtp}
                        onClick={handleResendOtp}
                        className="font-semibold text-emerald-800 hover:underline cursor-pointer shrink-0"
                      >
                        {t.login.resendOtp}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {activeStep === 'role_setup' && (
                <form onSubmit={handleEnterDashboard} className="space-y-4">
                  <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E2E8E4]">
                    <div>
                      <p className="text-xs font-semibold text-emerald-800 font-mono-num">
                        {formattedPhone || user?.email || t.login.kicker}
                      </p>
                      <h1 className="text-xl sm:text-2xl font-bold text-[#111C16] mt-1">
                        {t.login.chooseRoleTitle}
                      </h1>
                      <p className="text-xs text-[#4A5951] mt-1">{t.login.chooseRoleSubtitle}</p>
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-[#E2E8E4] rounded-lg hover:bg-red-50 shrink-0 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t.login.signOut}</span>
                    </button>
                  </div>

                  {error && (
                    <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                      {error}
                    </div>
                  )}

                  {renderRoleCards()}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {roleChoice === 'farmer' ? (
                      <div>
                        <label className="block text-xs font-medium text-[#111C16] mb-1">
                          {xt.farmerNameLabel} *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={farmerName}
                          onChange={(e) => setFarmerName(e.target.value)}
                          placeholder={xt.farmerNameLabel}
                          className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-[#111C16] mb-1">
                            {xt.providerNameLabel} *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={providerName}
                            onChange={(e) => setProviderName(e.target.value)}
                            placeholder={xt.providerNameLabel}
                            className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#111C16] mb-1">
                            {t.login.businessLabel}
                          </label>
                          <input
                            type="text"
                            maxLength={120}
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            placeholder={t.profileModal.businessPlaceholder}
                            className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-[#111C16] mb-1">
                        {t.login.phoneLabel}
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={24}
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  {/* Modern Delivery-Style Farm Land Address / Provider Base Address Setup */}
                  <div className="pt-2 border-t border-[#E2E8E4]">
                    <FarmAddressFields
                      compact
                      roleType={roleChoice}
                      language={language}
                      label={addrLabel}
                      onLabelChange={setAddrLabel}
                      surveyOrHouseNo={surveyOrHouseNo}
                      onSurveyOrHouseNoChange={setSurveyOrHouseNo}
                      village={village}
                      onVillageChange={setVillage}
                      taluk={taluk}
                      onTalukChange={setTaluk}
                      district={district}
                      onDistrictChange={setDistrict}
                      pincode={pincode}
                      onPincodeChange={setPincode}
                      landmark={landmark}
                      onLandmarkChange={setLandmark}
                      landAcres={landAcres}
                      onLandAcresChange={setLandAcres}
                      landCropAccess={landCropAccess}
                      onLandCropAccessChange={setLandCropAccess}
                      gpsCoords={gpsCoords}
                      gpsLoading={gpsLoading}
                      gpsMsg={gpsMsg}
                      onAttachGps={handleAttachGps}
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
            <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E2E8E4] min-h-[280px] bg-slate-100 relative">
              <img
                src="/src/assets/images/hero_agriconnect_tractor_1797010358042.jpg"
                alt="Agricultural tractor preparing farmland at sunrise"
                referrerPolicy="no-referrer"
                className="w-full h-full lg:h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white">
                <p className="text-xs font-medium text-white/90">AgriConnect</p>
                <p className="text-base font-semibold mt-1">{t.marketplace.readyForScheduling}</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
