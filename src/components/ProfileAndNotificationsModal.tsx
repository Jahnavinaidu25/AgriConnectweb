import { useState } from 'react';
import type { User } from 'firebase/auth';
import { Bell, Check, LogOut, MapPin, Pencil, RotateCcw, Tractor, X } from 'lucide-react';
import { LOCATION_HUBS } from '../data/catalog';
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
  const [hubName, setHubName] = useState(
    LOCATION_HUBS.find((h) => h.district === profile?.district)?.name ?? LOCATION_HUBS[0].name,
  );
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const hub = LOCATION_HUBS.find((h) => h.name === hubName) ?? LOCATION_HUBS[0];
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
        location: hub.name,
        district: hub.district,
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
  const resolvedArea = profile ? `${profile.location} (${profile.district})` : `${hubName}`;
  const resolvedAddress = privateInfo?.address || address || t.profileModal.notProvided;
  const resolvedRoleLabel =
    activeRole === 'provider' ? t.profileModal.providerRole : t.profileModal.farmerRole;
  const resolvedLangLabel =
    LANGUAGE_LABELS[profile?.preferredLanguage ?? currentLanguage] ?? currentLanguage;
  const roleSavedAddresses = savedAddresses.filter((a) => a.roleType === activeRole);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E2E8E4] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8E4]">
          <div>
            <h2 className="text-lg font-bold text-[#111C16]">
              {isAuthenticated ? t.profileModal.accountTitle : t.profileModal.signInTitle}
            </h2>
            {isAuthenticated && (
              <p className="text-xs text-[#4A5951] mt-0.5 font-mono-num">
                ID: {profile?.uid?.slice(0, 12) ?? user?.uid.slice(0, 12)} ·{' '}
                {user?.email || privateInfo?.phone || ''}{' '}
                {isAdmin ? `· ${t.profileModal.adminBadge}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4A5951] hover:text-[#111C16] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isAuthenticated ? (
          <div className="py-6 space-y-4">
            <p className="text-sm text-[#4A5951] leading-relaxed">{t.profileModal.signInDesc}</p>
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
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                {error}
              </div>
            )}

            {clearedNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-700/20 rounded-lg text-xs font-medium text-emerald-900">
                {t.profileModal.bookingsClearedMsg}
              </div>
            )}

            {demoLoadedNotice && (
              <div className="p-3 bg-emerald-50 border border-emerald-700/20 rounded-lg text-xs font-medium text-emerald-900">
                {xt.demoLoadedBanner}
              </div>
            )}

            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111C16]">{t.profileModal.myDetailsTitle}</h3>
              <button
                type="button"
                onClick={() => {
                  setClearedNotice(false);
                  setIsEditing(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 border border-[#E2E8E4] rounded-lg hover:bg-[#F7F9F7] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t.profileModal.editDetails}</span>
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 py-4 border-y border-[#E2E8E4]">
              {isFarmerRole && (
                <div>
                  <dt className="text-xs text-[#4A5951]">{xt.farmerNameLabel}</dt>
                  <dd className="text-sm font-semibold text-[#111C16] mt-0.5">
                    {getFarmerNameForProfile(profile, t.profileModal.notProvided)}
                  </dd>
                </div>
              )}

              {isProviderRole && (
                <div>
                  <dt className="text-xs text-[#4A5951]">{xt.providerNameLabel}</dt>
                  <dd className="text-sm font-semibold text-[#111C16] mt-0.5">
                    {getProviderNameForProfile(profile, t.profileModal.notProvided)}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs text-[#4A5951]">{t.profileModal.phoneNumber}</dt>
                <dd className="text-sm font-semibold text-[#111C16] mt-0.5 font-mono-num">
                  {resolvedPhone}
                </dd>
              </div>

              {isProviderRole && (
                <div>
                  <dt className="text-xs text-[#4A5951]">Provider Contact Phone</dt>
                  <dd className="text-sm font-semibold text-[#111C16] mt-0.5 font-mono-num">
                    {resolvedProviderPhone}
                  </dd>
                </div>
              )}

              <div>
                <dt className="text-xs text-[#4A5951]">{t.profileModal.primaryRole}</dt>
                <dd className="text-sm font-semibold text-[#111C16] mt-0.5">{resolvedRoleLabel}</dd>
              </div>

              <div>
                <dt className="text-xs text-[#4A5951]">{t.profileModal.farmingRegion}</dt>
                <dd className="text-sm font-semibold text-[#111C16] mt-0.5">{resolvedArea}</dd>
              </div>

              <div>
                <dt className="text-xs text-[#4A5951]">{t.profileModal.villageAddress}</dt>
                <dd className="text-sm font-semibold text-[#111C16] mt-0.5">{resolvedAddress}</dd>
              </div>

              <div>
                <dt className="text-xs text-[#4A5951]">{t.profileModal.preferredLanguage}</dt>
                <dd className="text-sm font-semibold text-[#111C16] mt-0.5">{resolvedLangLabel}</dd>
              </div>

              {resolvedEmail && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#4A5951]">{t.profileModal.emailLabel}</dt>
                  <dd className="text-sm font-medium text-[#111C16] mt-0.5 break-all">
                    {resolvedEmail}
                  </dd>
                </div>
              )}

              {isProviderRole && profile?.businessName && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#4A5951]">{t.profileModal.businessName}</dt>
                  <dd className="text-sm font-semibold text-[#111C16] mt-0.5">
                    {profile.businessName}
                  </dd>
                </div>
              )}
            </dl>

            <div className="bg-[#F7F9F7] border border-[#E2E8E4] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#111C16]">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700" />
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
                    className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                  >
                    {xt.changeAddressBtn}
                  </button>
                )}
              </div>
              {roleSavedAddresses.length === 0 ? (
                <p className="text-xs text-[#4A5951]">{xt.noAddressesSaved}</p>
              ) : (
                <div className="space-y-1.5">
                  {roleSavedAddresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="text-xs text-[#4A5951] bg-white border border-[#E2E8E4] rounded-lg px-3 py-2"
                    >
                      <span className="font-semibold text-[#111C16]">{addr.label}: </span>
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
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-[#E2E8E4] rounded-lg hover:bg-red-50 cursor-pointer"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-50 border border-emerald-700/30 text-emerald-900 rounded-lg hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                  >
                    <Tractor className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{loadingDemo ? xt.loadingDemoData : xt.loadDemoDataBtn}</span>
                  </button>
                )}

                {onClearBookings && (
                  <button
                    type="button"
                    onClick={handleResetBookings}
                    disabled={clearingBookings || loadingDemo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#111C16] border border-[#E2E8E4] rounded-lg hover:bg-[#F7F9F7] disabled:opacity-50 cursor-pointer"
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
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
                {error}
              </div>
            )}

            <div className="p-3 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-xs text-[#4A5951]">
              <span className="font-semibold text-[#111C16]">{t.profileModal.primaryRole}: </span>
              <span>{resolvedRoleLabel}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isFarmerRole && (
                <div>
                  <label className="block text-xs font-medium text-[#111C16] mb-1">
                    {xt.farmerNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={farmerDisplayName}
                    onChange={(e) => setFarmerDisplayName(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
                  />
                </div>
              )}

              {isProviderRole && (
                <div>
                  <label className="block text-xs font-medium text-[#111C16] mb-1">
                    {xt.providerNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={providerDisplayName}
                    onChange={(e) => setProviderDisplayName(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.profileModal.phoneNumber}
                </label>
                <input
                  type="tel"
                  required
                  maxLength={24}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm font-mono-num"
                />
              </div>

              {isProviderRole && (
                <div>
                  <label className="block text-xs font-medium text-[#111C16] mb-1">
                    Provider Contact Phone
                  </label>
                  <input
                    type="tel"
                    maxLength={24}
                    value={providerPhone}
                    onChange={(e) => setProviderPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm font-mono-num"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.profileModal.farmingRegion}
                </label>
                <select
                  value={hubName}
                  onChange={(e) => setHubName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm"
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
                  {t.profileModal.preferredLanguage}
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => {
                    const nextLang = e.target.value as PreferredLanguage;
                    setPreferredLanguage(nextLang);
                    onChangeLanguage?.(nextLang);
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#E2E8E4] rounded-lg text-sm"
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
              <label className="block text-xs font-medium text-[#111C16] mb-1">
                {t.profileModal.villageAddress}
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.profileModal.addressPlaceholder}
                className="w-full px-3 py-2 border border-[#E2E8E4] rounded-lg text-sm"
              />
            </div>

            {isProviderRole && (
              <div className="pt-3 border-t border-[#E2E8E4]">
                <label className="block text-xs font-medium text-[#111C16] mb-1">
                  {t.profileModal.businessName}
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
            )}

            <div className="pt-4 border-t border-[#E2E8E4] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-[#E2E8E4] rounded-lg hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.profileModal.signOut}</span>
              </button>

              <div className="flex items-center gap-2">
                {profile && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3.5 py-2 text-xs font-medium text-[#4A5951] border border-[#E2E8E4] rounded-lg hover:bg-[#F7F9F7] cursor-pointer"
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
      className="fixed inset-0 z-[60] bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E2E8E4] rounded-xl max-w-md w-full max-h-[80vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E4]">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-700" />
            <h3 className="text-base font-bold text-[#111C16]">{t.profileModal.notificationsTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#4A5951] hover:text-[#111C16] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div role="alert" className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            {error}
          </div>
        )}

        {notifications.length === 0 ? (
          <p className="text-sm text-[#4A5951] py-6 text-center">
            {t.profileModal.noNotifications}
          </p>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-lg border ${
                  n.isRead ? 'border-[#E2E8E4] bg-white' : 'border-emerald-700/30 bg-emerald-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#111C16]">{n.title}</div>
                    <p className="text-xs text-[#4A5951] mt-1">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      disabled={busyId === n.id}
                      onClick={() => void handleMarkRead(n.id)}
                      aria-label="Mark notification as read"
                      className="p-1 text-emerald-800 hover:bg-emerald-100 rounded cursor-pointer shrink-0 disabled:opacity-50"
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
