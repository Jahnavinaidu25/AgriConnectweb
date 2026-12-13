import { useState } from 'react';
import { Check, Edit3, MapPin, Plus, Trash2, X } from 'lucide-react';
import { LOCATION_HUBS } from '../data/catalog';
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
  combineLandAreaNote,
  splitLandAreaNote,
} from './FarmAddressFields';
import { detectDeviceLocation } from '../utils/geolocation';

export interface AddressDraftInput {
  id?: string;
  roleType: UserRole;
  label: string;
  surveyOrHouseNo: string;
  village: string;
  taluk: string;
  district: string;
  pincode: string;
  landmark: string;
  landAreaNote: string;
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
  const [isDefault, setIsDefault] = useState(true);

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const openAddForm = () => {
    setEditingAddr(null);
    setLabel(presets[0]);
    setSurveyOrHouseNo('');
    setVillage('');
    setTaluk('');
    setDistrict(LOCATION_HUBS[0].district);
    setPincode('');
    setLandmark('');
    setLandAcres('');
    setLandCropAccess('');
    setGpsCoords(null);
    setGpsMsg(null);
    setIsDefault(true);
    setError(null);
    setMode('form');
  };

  const openEditForm = (addr: SavedAddress) => {
    const parsedLand = splitLandAreaNote(addr.landAreaNote);
    setEditingAddr(addr);
    setLabel(addr.label);
    setSurveyOrHouseNo(addr.surveyOrHouseNo);
    setVillage(addr.village);
    setTaluk(addr.taluk);
    setDistrict(addr.district);
    setPincode(addr.pincode);
    setLandmark(addr.landmark);
    setLandAcres(parsedLand.acres);
    setLandCropAccess(parsedLand.cropAccess);
    setGpsCoords({ lat: addr.lat, lng: addr.lng });
    setGpsMsg(null);
    setIsDefault(addr.isDefault || addr.id === activeAddressId);
    setError(null);
    setMode('form');
  };

  const handleAttachGps = async () => {
    setGpsLoading(true);
    setGpsMsg(xt.gpsDetecting);
    const matchedHub =
      LOCATION_HUBS.find((h) => h.district.toLowerCase() === district.trim().toLowerCase()) ??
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (village.trim().length < 2) {
      setError('Please enter your village or town name.');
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
        surveyOrHouseNo: surveyOrHouseNo.trim(),
        village: village.trim(),
        taluk: taluk.trim(),
        district: district.trim() || matchedHub.district,
        pincode: pincode.trim(),
        landmark: landmark.trim(),
        landAreaNote:
          roleType === 'farmer' ? combineLandAreaNote(landAcres, landCropAccess) : '',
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
      className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E2E8E4] rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E4]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-700/20 text-emerald-700 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#111C16]">
                {roleType === 'provider' ? xt.addressBookTitleProvider : xt.addressBookTitleFarmer}
              </h2>
              <p className="text-xs text-[#4A5951]">
                {roleType === 'farmer' ? xt.bookingAddressHint : t.providerView.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close address dialog"
            className="p-1.5 text-[#4A5951] hover:text-[#111C16] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            {error}
          </div>
        )}

        {mode === 'list' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={openAddForm}
              className="w-full py-3 px-4 border border-dashed border-emerald-700/50 bg-emerald-50/50 text-emerald-900 text-sm font-semibold rounded-xl hover:bg-emerald-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{roleType === 'provider' ? xt.addProviderAddressBtn : xt.addFarmAddressBtn}</span>
            </button>

            {roleAddresses.length === 0 ? (
              <p className="text-sm text-[#4A5951] text-center py-6">{xt.noAddressesSaved}</p>
            ) : (
              <div className="space-y-3">
                {roleAddresses.map((addr) => {
                  const isActive = addr.id === activeAddressId || (addr.isDefault && !activeAddressId);
                  return (
                    <div
                      key={addr.id}
                      className={`border rounded-xl p-4 transition-colors ${
                        isActive
                          ? 'border-emerald-700 bg-emerald-50/40 ring-1 ring-emerald-700/40'
                          : 'border-[#E2E8E4] bg-[#F7F9F7] hover:bg-white'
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
                            <span className="text-sm font-bold text-[#111C16]">{addr.label}</span>
                            {addr.surveyOrHouseNo && (
                              <>
                                <span aria-hidden="true" className="text-[#4A5951]">·</span>
                                <span className="font-mono-num font-semibold text-[#111C16]">
                                  {addr.surveyOrHouseNo}
                                </span>
                              </>
                            )}
                            {isActive && (
                              <>
                                <span aria-hidden="true" className="text-[#4A5951]">·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{xt.defaultBadge}</span>
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-xs text-[#4A5951] mt-1 leading-relaxed">
                            {formatSavedAddress(addr)}
                          </p>
                          {addr.landAreaNote && (
                            <p className="text-[11px] font-medium text-emerald-800 mt-1">
                              {addr.landAreaNote}
                            </p>
                          )}
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(addr)}
                            aria-label="Edit address"
                            className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#4A5951] hover:text-[#111C16] bg-white border border-[#E2E8E4] rounded-lg cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {roleAddresses.length > 1 && (
                            <button
                              type="button"
                              disabled={busyId === addr.id}
                              onClick={() => handleDeleteCard(addr.id)}
                              aria-label="Delete address"
                              className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center text-red-700 hover:bg-red-50 bg-white border border-[#E2E8E4] rounded-lg cursor-pointer"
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
                className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
              >
                ← Back to saved addresses ({roleAddresses.length})
              </button>
            )}

            <FarmAddressFields
              roleType={roleType}
              language={language}
              label={label}
              onLabelChange={setLabel}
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

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111C16] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>{xt.setDefaultAddress}</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8E4]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 min-h-[42px] text-xs font-medium border border-[#E2E8E4] rounded-lg cursor-pointer"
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
