import { useState } from 'react';
import { Check, Edit3, MapPin, Plus, Trash2, X } from 'lucide-react';
import { LOCATION_HUBS, isKarnatakaDistrict, normalizeKarnatakaDistrict } from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import {
  PreferredLanguage,
  SavedAddress,
  UserRole,
  formatSavedAddress,
} from '../types/marketplace';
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

export interface AddressDraftInput {
  id?: string;
  roleType: UserRole;
  label: string;
  state: string;
  village: string;
  fullAddress: string;
  district: string;
  lat: number;
  lng: number;
  isDefault: boolean;
}

interface AddressBookModalProps {
  open: boolean;
  roleType: UserRole;
  language: PreferredLanguage;
  t: TranslationBundle;
  addresses: SavedAddress[];
  activeAddressId: string | null;
  initialView?: 'list' | 'add';
  onClose: () => void;
  onSelectAddress: (addr: SavedAddress) => Promise<void>;
  onSaveAddress: (input: AddressDraftInput) => Promise<SavedAddress>;
  onDeleteAddress: (addressId: string) => Promise<void>;
}

function getGpsErrorMessage(
  reason: LiveGpsErrorReason | undefined,
  xt: (typeof EXTRA_TRANSLATIONS)[PreferredLanguage],
): string {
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
}

export function AddressBookModal({
  open,
  roleType,
  language,
  t,
  addresses,
  activeAddressId,
  initialView = 'list',
  onClose,
  onSelectAddress,
  onSaveAddress,
  onDeleteAddress,
}: AddressBookModalProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const roleAddresses = addresses.filter((a) => a.roleType === roleType);
  const presets = roleType === 'provider' ? PROVIDER_LABEL_PRESETS : FARMER_LABEL_PRESETS;

  const [mode, setMode] = useState<'list' | 'form'>(
    initialView === 'add' || roleAddresses.length === 0 ? 'form' : 'list',
  );
  const [editingAddr, setEditingAddr] = useState<SavedAddress | null>(null);

  const [label, setLabel] = useState<string>(presets[0]);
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
  const [isDefault, setIsDefault] = useState(true);

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const applyReverseGeocodedCoords = async (coords: { lat: number; lng: number }) => {
    setResolvingAddress(true);
    setGpsError(null);
    try {
      const resolved = await reverseGeocodeCoords(coords.lat, coords.lng);
      const nextState = resolved.state || 'Karnataka';
      setStateName(nextState);

      if (nextState === 'Karnataka') {
        const normalizedDist = normalizeKarnatakaDistrict(resolved.district);
        if (isKarnatakaDistrict(normalizedDist)) {
          setDistrict(normalizedDist);
        }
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

  const openAddForm = () => {
    setEditingAddr(null);
    setLabel(presets[0]);
    setStateName('Karnataka');
    setDistrict(LOCATION_HUBS[0].district);
    setVillage('');
    setFullAddress('');
    setGpsCoords(null);
    setGpsConfirmed(false);
    setGpsMsg(null);
    setGpsError(null);
    setIsDefault(true);
    setError(null);
    setMode('form');
  };

  const openEditForm = (addr: SavedAddress) => {
    const normalized = normalizeKarnatakaDistrict(addr.district);
    const isKar = addr.state ? addr.state === 'Karnataka' : isKarnatakaDistrict(normalized);
    setEditingAddr(addr);
    setLabel(addr.label);
    setStateName(addr.state || (isKar ? 'Karnataka' : 'Other'));
    setDistrict(isKar ? (isKarnatakaDistrict(normalized) ? normalized : LOCATION_HUBS[0].district) : addr.district);
    setVillage(addr.village);
    setFullAddress(addr.fullAddress || formatSavedAddress(addr));
    setGpsCoords({ lat: addr.lat, lng: addr.lng });
    setGpsConfirmed(true);
    setGpsMsg(null);
    setGpsError(null);
    setIsDefault(addr.isDefault || addr.id === activeAddressId);
    setError(null);
    setMode('form');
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
      setGpsError(getGpsErrorMessage(live.errorReason, xt));
      return;
    }

    setGpsCoords(live.coords);
    await applyReverseGeocodedCoords(live.coords);
  };

  const handleMapCoordsChange = async (coords: { lat: number; lng: number }) => {
    setGpsCoords(coords);
    setGpsConfirmed(false);
    await applyReverseGeocodedCoords(coords);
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
    setGpsMsg(
      `${xt.locationConfirmedBadge}: ${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`,
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (district.trim().length < 2) {
      setError('Please select your district.');
      return;
    }
    if (village.trim().length < 2) {
      setError('Please enter your village or town name.');
      return;
    }
    if (fullAddress.trim().length < 2) {
      setError('Please enter your full address.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const matchedHub =
        LOCATION_HUBS.find((h) => h.district.toLowerCase() === district.trim().toLowerCase()) ??
        LOCATION_HUBS[0];

      const saved = await onSaveAddress({
        id: editingAddr?.id,
        roleType,
        label: label.trim() || presets[0],
        state: stateName.trim() || 'Karnataka',
        village: village.trim(),
        fullAddress: fullAddress.trim(),
        district: district.trim() || matchedHub.district,
        lat: gpsCoords?.lat ?? matchedHub.lat,
        lng: gpsCoords?.lng ?? matchedHub.lng,
        isDefault,
      });
      await onSelectAddress(saved);
      setMode('list');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectCard = async (addr: SavedAddress) => {
    setBusyId(addr.id);
    setError(null);
    try {
      await onSelectAddress(addr);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch address.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCard = async (addressId: string) => {
    setBusyId(addressId);
    setError(null);
    try {
      await onDeleteAddress(addressId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete address.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-5 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E4] dark:border-[#26362C]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/20 dark:border-emerald-600/30 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#111C16] dark:text-[#EDF5EF]">
                {roleType === 'provider' ? xt.addressBookTitleProvider : xt.addressBookTitleFarmer}
              </h2>
              <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3]">
                {roleType === 'farmer' ? xt.bookingAddressHint : t.providerView.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close address dialog"
            className="p-1.5 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg text-xs text-red-800 dark:text-red-200"
          >
            {error}
          </div>
        )}

        {mode === 'list' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={openAddForm}
              className="w-full py-3 px-4 border border-dashed border-emerald-700/50 dark:border-emerald-500/40 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 text-sm font-semibold rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-950/50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{roleType === 'provider' ? xt.addProviderAddressBtn : xt.addFarmAddressBtn}</span>
            </button>

            {roleAddresses.length === 0 ? (
              <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3] text-center py-6">
                {xt.noAddressesSaved}
              </p>
            ) : (
              <div className="space-y-3">
                {roleAddresses.map((addr) => {
                  const isActive = addr.id === activeAddressId || (addr.isDefault && !activeAddressId);
                  return (
                    <div
                      key={addr.id}
                      className={`border rounded-xl p-4 transition-colors ${
                        isActive
                          ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30 ring-1 ring-emerald-700/40'
                          : 'border-[#E2E8E4] dark:border-[#26362C] bg-[#F7F9F7] dark:bg-[#101914] hover:bg-white dark:hover:bg-[#16221B]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          disabled={busyId === addr.id}
                          onClick={() => handleSelectCard(addr)}
                          className="text-left flex-1 cursor-pointer focus:outline-none"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-sm font-bold text-[#111C16] dark:text-[#EDF5EF]">
                              {addr.label}
                            </span>
                            {isActive && (
                              <>
                                <span aria-hidden="true" className="text-[#4A5951] dark:text-[#9BB0A3]">·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 dark:text-emerald-300">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{xt.defaultBadge}</span>
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-1 leading-relaxed">
                            {formatSavedAddress(addr)}
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(addr)}
                            aria-label="Edit address"
                            className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {roleAddresses.length > 1 && (
                            <button
                              type="button"
                              disabled={busyId === addr.id}
                              onClick={() => handleDeleteCard(addr.id)}
                              aria-label="Delete address"
                              className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {roleAddresses.length > 0 && (
              <button
                type="button"
                onClick={() => setMode('list')}
                className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
              >
                ← Back to saved addresses ({roleAddresses.length})
              </button>
            )}

            <FarmAddressFields
              roleType={roleType}
              language={language}
              t={t}
              label={label}
              onLabelChange={setLabel}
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

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-emerald-700"
              />
              <span>{xt.setDefaultAddress}</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8E4] dark:border-[#26362C]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[42px] text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg cursor-pointer hover:bg-[#F7F9F7] dark:hover:bg-[#101914]"
              >
                {t.bookingsView.cancelLabel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 min-h-[42px] text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? t.profileModal.saving : xt.saveAddressBtn}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
