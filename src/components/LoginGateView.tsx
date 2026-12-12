import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Globe, KeyRound, LogOut, Phone, Tractor, Users } from 'lucide-react';
import { LOCATION_HUBS } from '../data/catalog';
import { LANGUAGE_LABELS, TranslationBundle } from '../data/i18n';
import {
  PreferredLanguage,
  UserProfile,
  UserRole,
  VerificationStatus,
} from '../types/marketplace';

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
    selectedRole: UserRole,
  ) => Promise<'entered' | 'needs_onboarding'>;
  onSignInGoogle: (selectedRole: UserRole) => Promise<void>;
  onSignOut: () => Promise<void>;
  onCompleteOnboarding: (data: {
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
  onSignInGoogle,
  onSignOut,
  onCompleteOnboarding,
}: LoginGateViewProps) {
  const initialDigits = normalizePhoneDigits(initialPhone);
  const needsGoogleOnboarding = Boolean(user && !existingProfile);

  const [step, setStep] = useState<LoginStep>(needsGoogleOnboarding ? 'role_setup' : 'phone');
  const [phoneInput, setPhoneInput] = useState(initialDigits);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');

  const [role, setRole] = useState<UserRole>(existingProfile?.role ?? initialRole);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [hubName, setHubName] = useState(LOCATION_HUBS[0].name);
  const [address, setAddress] = useState('');
  const [businessName, setBusinessName] = useState('');

  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formattedPhone = (() => {
    const digits = normalizePhoneDigits(phoneInput);
    return digits.length >= 10 ? `+91 ${digits}` : phoneInput.trim();
  })();

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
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
    const nextOtp = generateFakeOtp();
    setGeneratedOtp(nextOtp);
    setOtpInput('');
    setError(null);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = otpInput.trim();
    if (!entered || (entered !== generatedOtp && entered !== '123456')) {
      setError(t.login.invalidOtpError);
      return;
    }
    setVerifyingOtp(true);
    setError(null);
    try {
      const outcome = await onPhoneOtpVerified(formattedPhone, role);
      if (outcome === 'needs_onboarding') {
        setStep('role_setup');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify OTP. Please try again.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSigningInGoogle(true);
    setError(null);
    try {
      await onSignInGoogle(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSigningInGoogle(false);
    }
  };

  const handleEnterDashboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const hub = LOCATION_HUBS.find((h) => h.name === hubName) ?? LOCATION_HUBS[0];
      await onCompleteOnboarding({
        displayName: displayName.trim() || user?.displayName || 'AgriConnect User',
        role,
        location: hub.name,
        district: hub.district,
        preferredLanguage: language,
        businessName: role === 'provider' ? businessName.trim() : '',
        verificationStatus: 'none',
        serviceRadiusKm: 25,
        licenceNumber: '',
        phone: formattedPhone || 'Not provided',
        address: address.trim() || `${hub.name}, ${hub.district}`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save setup. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const activeStep: LoginStep = needsGoogleOnboarding ? 'role_setup' : step;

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
            {/* Left Card: Phone + Fake OTP Login or Role Setup */}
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
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                      {error}
                    </div>
                  )}

                  {/* Select Farmer vs Service Provider directly during login */}
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#111C16]">
                      {t.login.loginRolePrompt}
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        aria-pressed={role === 'farmer'}
                        onClick={() => setRole('farmer')}
                        className={`border rounded-xl p-4 text-left transition-colors cursor-pointer space-y-1 ${
                          role === 'farmer'
                            ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                            : 'border-[#E2E8E4] bg-[#F7F9F7] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-sm font-bold text-[#111C16]">
                          <Tractor className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>{t.login.farmerTitle}</span>
                        </div>
                        <p className="text-xs text-[#4A5951] leading-relaxed">
                          {t.login.farmerDesc}
                        </p>
                      </button>

                      <button
                        type="button"
                        aria-pressed={role === 'provider'}
                        onClick={() => setRole('provider')}
                        className={`border rounded-xl p-4 text-left transition-colors cursor-pointer space-y-1 ${
                          role === 'provider'
                            ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                            : 'border-[#E2E8E4] bg-[#F7F9F7] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-sm font-bold text-[#111C16]">
                          <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>{t.login.providerTitle}</span>
                        </div>
                        <p className="text-xs text-[#4A5951] leading-relaxed">
                          {t.login.providerDesc}
                        </p>
                      </button>
                    </div>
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
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder={t.login.phoneInputPlaceholder}
                          className="flex-1 px-3.5 py-3 border border-[#E2E8E4] rounded-lg text-base font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3.5 px-6 min-h-[50px] bg-emerald-700 text-white text-base font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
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
                        disabled={signingInGoogle}
                        onClick={handleGoogleLogin}
                        className="w-full py-2.5 px-4 border border-[#E2E8E4] bg-white text-[#111C16] text-sm font-medium rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {signingInGoogle ? t.login.signingIn : t.login.signInButton}
                      </button>
                    </div>
                  )}
                </>
              )}

              {activeStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E8E4]">
                    <div>
                      <p className="text-xs font-semibold text-emerald-800 font-mono-num">
                        {role === 'provider' ? t.login.providerTitle : t.login.farmerTitle} · {formattedPhone}
                      </p>
                      <h1 className="text-2xl font-bold text-[#111C16] mt-1">
                        {t.login.otpLabel}
                      </h1>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center p-1 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg">
                        {(['farmer', 'provider'] as UserRole[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRole(r)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                              role === r
                                ? 'bg-emerald-700 text-white'
                                : 'text-[#4A5951] hover:text-[#111C16]'
                            }`}
                          >
                            {r === 'farmer' ? t.login.farmerTitle : t.login.providerTitle}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setStep('phone');
                          setError(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium border border-[#E2E8E4] text-[#4A5951] rounded-lg hover:text-[#111C16] shrink-0 cursor-pointer"
                      >
                        {t.login.changePhone}
                      </button>
                    </div>
                  </div>

                  {/* Clear Demo OTP helper box for testing */}
                  <div className="p-4 bg-emerald-50 border border-emerald-700/25 rounded-xl flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="w-4 h-4 text-emerald-800 shrink-0" />
                      <div className="text-sm text-emerald-950">
                        <span>{t.login.otpSentHint}: </span>
                        <strong className="font-mono-num text-base tracking-wider">
                          {generatedOtp}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOtpInput(generatedOtp)}
                      className="px-3 py-1.5 text-xs font-semibold bg-white border border-emerald-700/30 text-emerald-900 rounded-lg hover:bg-emerald-100 cursor-pointer"
                    >
                      {t.login.autoFillOtp}
                    </button>
                  </div>

                  {error && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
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
                <form onSubmit={handleEnterDashboard} className="space-y-5">
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E2E8E4]">
                    <div>
                      <p className="text-xs font-semibold text-emerald-800 font-mono-num">
                        {formattedPhone || user?.email || t.login.kicker}
                      </p>
                      <h1 className="text-2xl font-bold text-[#111C16] mt-1">
                        {t.login.chooseRoleTitle}
                      </h1>
                      <p className="text-xs text-[#4A5951] mt-1">
                        {t.login.chooseRoleSubtitle}
                      </p>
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
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                      {error}
                    </div>
                  )}

                  {/* Big Easy-to-Tap Role Selector */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRole('farmer')}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        role === 'farmer'
                          ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                          : 'border-[#E2E8E4] bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-[#111C16]">
                        <Tractor className="w-4 h-4 text-emerald-700" />
                        <span>{t.login.farmerTitle}</span>
                      </div>
                      <p className="text-xs text-[#4A5951] mt-1">{t.login.farmerDesc}</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('provider')}
                      className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                        role === 'provider'
                          ? 'border-emerald-700 bg-emerald-50/70 ring-1 ring-emerald-700'
                          : 'border-[#E2E8E4] bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-[#111C16]">
                        <Users className="w-4 h-4 text-emerald-700" />
                        <span>{t.login.providerTitle}</span>
                      </div>
                      <p className="text-xs text-[#4A5951] mt-1">{t.login.providerDesc}</p>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#111C16] mb-1">
                        {t.login.yourName}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={t.login.yourName}
                        className="w-full px-3 py-2.5 border border-[#E2E8E4] rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111C16] mb-1">
                        {t.login.phoneLabel}
                      </label>
                      <input
                        type="tel"
                        maxLength={24}
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3 py-2.5 border border-[#E2E8E4] rounded-lg text-sm font-mono-num"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#111C16] mb-1">
                        {t.login.districtLabel}
                      </label>
                      <select
                        value={hubName}
                        onChange={(e) => setHubName(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white border border-[#E2E8E4] rounded-lg text-sm"
                      >
                        {LOCATION_HUBS.map((h) => (
                          <option key={h.name} value={h.name}>
                            {h.name} ({h.district})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111C16] mb-1">
                        {t.login.villageLabel}
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder={t.profileModal.addressPlaceholder}
                        className="w-full px-3 py-2.5 border border-[#E2E8E4] rounded-lg text-sm"
                      />
                    </div>
                  </div>

                  {role === 'provider' && (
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
                        className="w-full px-3 py-2.5 border border-[#E2E8E4] rounded-lg text-sm"
                      />
                    </div>
                  )}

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
                <p className="text-base font-semibold mt-1">
                  {t.marketplace.readyForScheduling}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
