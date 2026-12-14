import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Bell, Check, LogOut, MapPin, Pencil, RotateCcw, Tractor, X } from 'lucide-react';
import {
  INDIA_STATES,
  KARNATAKA_DISTRICTS,
  KARNATAKA_DISTRICT_HUBS,
  LOCATION_HUBS,
  isKarnatakaDistrict,
  normalizeKarnatakaDistrict,
} from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { LANGUAGE_LABELS, TranslationBundle } from '../data/i18n';
import {
  AppNotification,
  PreferredLanguage,
  SavedAddress,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VerificationStatus,
  formatSavedAddress,
  getFarmerNameForProfile,
  getProviderNameForProfile,
} from '../types/marketplace';

interface ProfileModalProps {
  open: boolean;
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  savedAddresses?: SavedAddress[];
  isAdmin: boolean;
  currentLanguage: PreferredLanguage;
  t: TranslationBundle;
  bookingCount?: number;
  onClearBookings?: () => Promise<void>;
  onLoadDemoData?: () => Promise<void>;
  onOpenAddressBook?: () => void;
  onChangeLanguage?: (lang: PreferredLanguage) => void;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (data: {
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
  }) => Promise<void>;
}

export function ProfileModal({
  open,
  user,
  profile,
  privateInfo,
  savedAddresses = [],
  isAdmin,
  currentLanguage,
  t,
  bookingCount = 0,
  onClearBookings,
  onLoadDemoData,
  onOpenAddressBook,
  onChangeLanguage,
  onClose,
  onSignIn,
  onSignOut,
  onSaveProfile,
}: ProfileModalProps) {
  const xt = EXTRA_TRANSLATIONS[currentLanguage];
  const activeRole: UserRole = profile?.role ?? 'farmer';
  const isFarmerRole = activeRole === 'farmer';
  const isProviderRole = activeRole === 'provider';

  const [farmerDisplayName, setFarmerDisplayName] = useState(
    getFarmerNameForProfile(profile, user?.displayName || ''),
  );
  const [providerDisplayName, setProviderDisplayName] = useState(
    getProviderNameForProfile(profile, ''),
  );
  const [role] = useState<UserRole>(activeRole);
  const [stateName, setStateName] = useState<string>(() =>
    !profile?.district || isKarnatakaDistrict(normalizeKarnatakaDistrict(profile.district))
      ? 'Karnataka'
      : 'Other',
  );
  const [districtName, setDistrictName] = useState<string>(() => {
    if (!profile?.district) return LOCATION_HUBS[0].district;
    const normalized = normalizeKarnatakaDistrict(profile.district);
    return isKarnatakaDistrict(normalized) ? normalized : profile.district;
  });
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(
    profile?.preferredLanguage ?? currentLanguage,
  );
  const [phone, setPhone] = useState(privateInfo?.phone ?? '');
  const [providerPhone, setProviderPhone] = useState(
    privateInfo?.providerPhone || privateInfo?.phone || '',
  );
  const [address, setAddress] = useState(privateInfo?.address ?? '');
  const [businessName, setBusinessName] = useState(profile?.businessName ?? '');
  const [isEditing, setIsEditing] = useState(!profile);
  const [saving, setSaving] = useState(false);
  const [clearingBookings, setClearingBookings] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [demoLoadedNotice, setDemoLoadedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAuthenticated = Boolean(user || profile);

  if (!open) return null;

  const isKarnataka = stateName === 'Karnataka';

  const handleStateChange = (nextState: string) => {
    setStateName(nextState);
    if (nextState === 'Karnataka' && !isKarnatakaDistrict(districtName)) {
      setDistrictName('Mandya');
    } else if (nextState !== 'Karnataka' && isKarnatakaDistrict(districtName)) {
      setDistrictName('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const cleanDistrict = districtName.trim() || LOCATION_HUBS[0].district;
      const hub = KARNATAKA_DISTRICT_HUBS.find(
        (h) => h.district.toLowerCase() === cleanDistrict.toLowerCase(),
      );
      const nextFarmerName = farmerDisplayName.trim() || user?.displayName || 'Farmer';
      const nextProviderName = providerDisplayName.trim() || businessName.trim();

      await onSaveProfile({
        displayName:
          role === 'provider'
            ? nextProviderName || nextFarmerName
            : nextFarmerName,
        role,
        allowedRoles: [role],
        farmerDisplayName: isFarmerRole ? nextFarmerName : profile?.farmerDisplayName ?? '',
        providerDisplayName: isProviderRole ? nextProviderName : profile?.providerDisplayName ?? '',
        location: hub ? hub.name : cleanDistrict,
        district: hub ? hub.district : cleanDistrict,
        preferredLanguage,
        businessName: isProviderRole ? businessName.trim() : '',
        verificationStatus: profile?.verificationStatus ?? 'none',
        serviceRadiusKm: profile?.serviceRadiusKm ?? 25,
        licenceNumber: profile?.licenceNumber ?? '',
        phone,
        providerPhone: isProviderRole ? providerPhone.trim() || phone : '',
        address,
      });
      setIsEditing(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleResetBookings = async () => {
    if (!onClearBookings) return;
    setClearingBookings(true);
    setError(null);
    setClearedNotice(false);
    setDemoLoadedNotice(false);
    try {
      await onClearBookings();
      setClearedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset bookings');
    } finally {
      setClearingBookings(false);
    }
  };

  const handleTriggerDemoData = async () => {
    if (!onLoadDemoData || loadingDemo) return;
    setLoadingDemo(true);
    setError(null);
    setClearedNotice(false);
    setDemoLoadedNotice(false);
    try {
      await onLoadDemoData();
      setDemoLoadedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load demo data');
    } finally {
      setLoadingDemo(false);
    }
  };

  const resolvedEmail = user?.email || privateInfo?.email || '';
  const resolvedPhone = privateInfo?.phone || phone || t.profileModal.notProvided;
  const resolvedProviderPhone =
    privateInfo?.providerPhone || privateInfo?.phone || providerPhone || t.profileModal.notProvided;
  const resolvedArea = profile
    ? profile.location === profile.district
      ? profile.district
      : `${profile.location} (${profile.district})`
    : districtName;
  const resolvedAddress = privateInfo?.address || address || t.profileModal.notProvided;
  const resolvedRoleLabel =
    activeRole === 'provider' ? t.profileModal.providerRole : t.profileModal.farmerRole;
  const resolvedLangLabel =
    LANGUAGE_LABELS[profile?.preferredLanguage ?? currentLanguage] ?? currentLanguage;
  const roleSavedAddresses = savedAddresses.filter((a) => a.roleType === activeRole);

  const inputClass =
    'w-full px-3 py-2 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8E4] dark:border-[#26362C]">
          <div>
            <h2 className="text-lg font-bold text-[#111C16] dark:text-[#EDF5EF]">
              {isAuthenticated ? t.profileModal.accountTitle : t.profileModal.signInTitle}
            </h2>
            {isAuthenticated && (
              <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-0.5 font-mono-num">
                ID: {profile?.uid?.slice(0, 12) ?? user?.uid.slice(0, 12)} ·{' '}
                {user?.email || privateInfo?.phone || ''}{' '}
                {isAdmin ? `· ${t.profileModal.adminBadge}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isAuthenticated ? (
          <div className="py-6 space-y-4">
            <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] leading-relaxed">
              {t.profileModal.signInDesc}
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full py-2.5 px-4 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              {t.profileModal.continueGoogle}
            </button>
          </div>
        ) : !isEditing ? (
          <div className="pt-4 space-y-5">
            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200">
                {error}
              </div>
            )}

            {clearedNotice && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-700/20 dark:border-emerald-500/30 rounded-lg text-xs font-medium text-emerald-900 dark:text-emerald-200">
                {t.profileModal.bookingsClearedMsg}
              </div>
            )}

            {demoLoadedNotice && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-700/20 dark:border-emerald-500/30 rounded-lg text-xs font-medium text-emerald-900 dark:text-emerald-200">
                {xt.demoLoadedBanner}
              </div>
            )}

            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111C16] dark:text-[#EDF5EF]">
                {t.profileModal.myDetailsTitle}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setClearedNotice(false);
                  setIsEditing(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 border border-[#E2E8E4] dark:border-[#26362C] rounded-lg hover:bg-[#F7F9F7] dark:hover:bg-[#1E2E24] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t.profileModal.editDetails}</span>
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 py-4 border-y border-[#E2E8E4] dark:border-[#26362C]">
              {isFarmerRole && (
                <div>
                  <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{xt.farmerNameLabel}</dt>
                  <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                    {getFarmerNameForProfile(profile, t.profileModal.notProvided)}
                  </dd>
                </div>
              )}

              {isProviderRole && (
                <div>
                  <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{xt.providerNameLabel}</dt>
                  <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                    {getProviderNameForProfile(profile, t.profileModal.notProvided)}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.profileModal.phoneNumber}</dt>
                <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5 font-mono-num">
                  {resolvedPhone}
                </dd>
              </div>

              {isProviderRole && (
                <div>
                  <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">Provider Contact Phone</dt>
                  <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5 font-mono-num">
                    {resolvedProviderPhone}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.profileModal.primaryRole}</dt>
                <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                  {resolvedRoleLabel}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.profileModal.farmingRegion}</dt>
                <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                  {resolvedArea}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.profileModal.villageAddress}</dt>
                <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                  {resolvedAddress}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.profileModal.preferredLanguage}</dt>
                <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                  {resolvedLangLabel}
                </dd>
              </div>

              {resolvedEmail && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.profileModal.emailLabel}</dt>
                  <dd className="text-sm font-medium text-[#111C16] dark:text-[#EDF5EF] mt-0.5 break-all">
                    {resolvedEmail}
                  </dd>
                </div>
              )}

              {isProviderRole && profile?.businessName && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{t.profileModal.businessName}</dt>
                  <dd className="text-sm font-semibold text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                    {profile.businessName}
                  </dd>
                </div>
              )}
            </dl>

            <div className="bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>
                    {isProviderRole ? xt.addressBookTitleProvider : xt.addressBookTitleFarmer} (
                    {roleSavedAddresses.length})
                  </span>
                </div>
                {onOpenAddressBook && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAddressBook();
                    }}
                    className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    {xt.changeAddressBtn}
                  </button>
                )}
              </div>
              {roleSavedAddresses.length === 0 ? (
                <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">{xt.noAddressesSaved}</p>
              ) : (
                <div className="space-y-1.5">
                  {roleSavedAddresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="text-xs text-[#4A5951] dark:text-[#9BB0A3] bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg px-3 py-2"
                    >
                      <span className="font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                        {addr.label}:{' '}
                      </span>
                      <span>{formatSavedAddress(addr)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-[#E2E8E4] dark:border-[#26362C] rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.profileModal.signOut}</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {onLoadDemoData && (
                  <button
                    type="button"
                    onClick={handleTriggerDemoData}
                    disabled={loadingDemo || clearingBookings}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-700/30 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-200 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-50 cursor-pointer"
                  >
                    <Tractor className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>{loadingDemo ? xt.loadingDemoData : xt.loadDemoDataBtn}</span>
                  </button>
                )}

                {onClearBookings && (
                  <button
                    type="button"
                    onClick={handleResetBookings}
                    disabled={clearingBookings || loadingDemo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#111C16] dark:text-[#EDF5EF] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg hover:bg-[#F7F9F7] dark:hover:bg-[#1E2E24] disabled:opacity-50 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>
                      {clearingBookings
                        ? t.profileModal.clearingBookings
                        : `${t.profileModal.clearBookings}${bookingCount > 0 ? ` (${bookingCount})` : ''}`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="pt-4 space-y-4">
            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200">
                {error}
              </div>
            )}

            <div className="p-3 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs text-[#4A5951] dark:text-[#9BB0A3]">
              <span className="font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                {t.profileModal.primaryRole}:{' '}
              </span>
              <span>{resolvedRoleLabel}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isFarmerRole && (
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {xt.farmerNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={farmerDisplayName}
                    onChange={(e) => setFarmerDisplayName(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              {isProviderRole && (
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    {xt.providerNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={providerDisplayName}
                    onChange={(e) => setProviderDisplayName(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {t.profileModal.phoneNumber}
                </label>
                <input
                  type="tel"
                  required
                  maxLength={24}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className={`${inputClass} font-mono-num`}
                />
              </div>

              {isProviderRole && (
                <div>
                  <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                    Provider Contact Phone
                  </label>
                  <input
                    type="tel"
                    maxLength={24}
                    value={providerPhone}
                    onChange={(e) => setProviderPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {xt.stateLabel} *
                </label>
                <select
                  value={stateName}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className={inputClass}
                >
                  {INDIA_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {t.profileModal.farmingRegion} *
                </label>
                {isKarnataka ? (
                  <select
                    required
                    value={isKarnatakaDistrict(districtName) ? districtName : ''}
                    onChange={(e) => setDistrictName(e.target.value)}
                    className={inputClass}
                  >
                    <option value="" disabled>
                      {xt.selectDistrictPlaceholder}
                    </option>
                    {KARNATAKA_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={districtName}
                    onChange={(e) => setDistrictName(e.target.value)}
                    placeholder={xt.districtPlaceholderOther}
                    className={inputClass}
                  />
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {t.profileModal.preferredLanguage}
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => {
                    const nextLang = e.target.value as PreferredLanguage;
                    setPreferredLanguage(nextLang);
                    onChangeLanguage?.(nextLang);
                  }}
                  className={inputClass}
                >
                  {(Object.keys(LANGUAGE_LABELS) as PreferredLanguage[]).map((langKey) => (
                    <option key={langKey} value={langKey}>
                      {LANGUAGE_LABELS[langKey]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                {t.profileModal.villageAddress}
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.profileModal.addressPlaceholder}
                className={inputClass}
              />
            </div>

            {isProviderRole && (
              <div className="pt-3 border-t border-[#E2E8E4] dark:border-[#26362C]">
                <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
                  {t.profileModal.businessName}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder={t.profileModal.businessPlaceholder}
                  className={inputClass}
                />
              </div>
            )}

            <div className="pt-4 border-t border-[#E2E8E4] dark:border-[#26362C] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-[#E2E8E4] dark:border-[#26362C] rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.profileModal.signOut}</span>
              </button>

              <div className="flex items-center gap-2">
                {profile && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3.5 py-2 text-xs font-medium text-[#4A5951] dark:text-[#9BB0A3] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg hover:bg-[#F7F9F7] dark:hover:bg-[#1E2E24] cursor-pointer"
                  >
                    {t.profileModal.cancelEdit}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? t.profileModal.saving : t.profileModal.saveProfile}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface NotificationsModalProps {
  open: boolean;
  t: TranslationBundle;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkRead: (id: string) => Promise<void>;
}

export function NotificationsModal({
  open,
  t,
  notifications,
  onClose,
  onMarkRead,
}: NotificationsModalProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleMarkRead = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await onMarkRead(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark notification as read.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-md w-full max-h-[80vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E4] dark:border-[#26362C]">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">
              {t.profileModal.notificationsTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200"
          >
            {error}
          </div>
        )}

        {notifications.length === 0 ? (
          <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] py-6 text-center">
            {t.profileModal.noNotifications}
          </p>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-lg border ${
                  n.isRead
                    ? 'border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#16221B]'
                    : 'border-emerald-700/30 dark:border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#111C16] dark:text-[#EDF5EF]">
                      {n.title}
                    </div>
                    <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-1">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      disabled={busyId === n.id}
                      onClick={() => void handleMarkRead(n.id)}
                      aria-label="Mark notification as read"
                      className="p-1 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

