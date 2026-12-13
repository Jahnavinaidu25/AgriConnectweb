import { useRef, useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import { LOCATION_HUBS } from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import {
  BLUEPRINT_LIMITS,
  PreferredLanguage,
  UserRole,
  clampStr,
  formatSavedAddress,
} from '../types/marketplace';
import { VoiceMicButton } from './VoiceInputControl';

export const FARMER_LABEL_PRESETS = ['Home Farm', 'Main Field', 'Leased Plot'] as const;
export const PROVIDER_LABEL_PRESETS = ['Main Depot', 'Tractor Yard', 'Garage'] as const;

const LAND_ACRE_QUICK_OPTIONS = ['1 Acre', '2 Acres', '5 Acres', '10 Acres'] as const;

export function splitLandAreaNote(note?: string): { acres: string; cropAccess: string } {
  const raw = (note ?? '').trim();
  if (!raw) return { acres: '', cropAccess: '' };
  const sepIdx = raw.indexOf('·');
  if (sepIdx !== -1) {
    return {
      acres: raw.slice(0, sepIdx).trim(),
      cropAccess: raw.slice(sepIdx + 1).trim(),
    };
  }
  if (/acre|guntha|bigha|hectare/i.test(raw)) {
    return { acres: raw, cropAccess: '' };
  }
  return { acres: '', cropAccess: raw };
}

export function combineLandAreaNote(acres: string, cropAccess: string): string {
  const parts = [acres.trim(), cropAccess.trim()].filter(Boolean);
  return clampStr(parts.join(' · '), BLUEPRINT_LIMITS.ADDR_LAND_NOTE_MAX);
}

interface FarmAddressFieldsProps {
  roleType: UserRole;
  language: PreferredLanguage;
  label: string;
  onLabelChange: (val: string) => void;
  surveyOrHouseNo: string;
  onSurveyOrHouseNoChange: (val: string) => void;
  village: string;
  onVillageChange: (val: string) => void;
  taluk: string;
  onTalukChange: (val: string) => void;
  district: string;
  onDistrictChange: (val: string) => void;
  pincode: string;
  onPincodeChange: (val: string) => void;
  landmark: string;
  onLandmarkChange: (val: string) => void;
  landAcres: string;
  onLandAcresChange: (val: string) => void;
  landCropAccess: string;
  onLandCropAccessChange: (val: string) => void;
  gpsCoords: { lat: number; lng: number } | null;
  gpsLoading: boolean;
  gpsMsg: string | null;
  onAttachGps: () => void;
  compact?: boolean;
}

export function FarmAddressFields({
  roleType,
  language,
  label,
  onLabelChange,
  surveyOrHouseNo,
  onSurveyOrHouseNoChange,
  village,
  onVillageChange,
  taluk,
  onTalukChange,
  district,
  onDistrictChange,
  pincode,
  onPincodeChange,
  landmark,
  onLandmarkChange,
  landAcres,
  onLandAcresChange,
  landCropAccess,
  onLandCropAccessChange,
  gpsCoords,
  gpsLoading,
  gpsMsg,
  onAttachGps,
  compact = false,
}: FarmAddressFieldsProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const presets: readonly string[] =
    roleType === 'provider' ? PROVIDER_LABEL_PRESETS : FARMER_LABEL_PRESETS;
  const isPresetSelected = presets.includes(label);
  const [customMode, setCustomMode] = useState(!isPresetSelected);
  const labelInputRef = useRef<HTMLInputElement | null>(null);

  const selectedHub =
    LOCATION_HUBS.find((h) => h.district.toLowerCase() === district.trim().toLowerCase()) ??
    LOCATION_HUBS[0];

  const previewAddress = formatSavedAddress({
    label: label.trim() || presets[0],
    surveyOrHouseNo,
    village,
    taluk,
    district: district || selectedHub.district,
    pincode,
    landmark,
  });

  const previewLandNote =
    roleType === 'farmer' ? combineLandAreaNote(landAcres, landCropAccess) : '';

  const inputPad = compact ? 'px-3 py-2 text-xs' : 'px-3 py-2.5 text-sm';

  return (
    <div className="space-y-5">
      {/* Location Pin Header Bar (Modern Delivery Flow) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-xl">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-white border border-[#E2E8E4] text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111C16]">
              {selectedHub.district} · {selectedHub.name}
            </div>
            <div className="text-[11px] text-[#4A5951] font-mono-num mt-0.5">
              {gpsCoords
                ? `${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`
                : xt.gpsNotPinnedHint}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={gpsLoading}
          onClick={onAttachGps}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-emerald-700/35 text-emerald-900 rounded-lg hover:bg-emerald-50 disabled:opacity-50 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <LocateFixed className="w-3.5 h-3.5 text-emerald-700" />
          <span>{gpsLoading ? '...' : xt.detectLocationBtn}</span>
        </button>
      </div>

      {gpsMsg && <p className="text-xs font-medium text-emerald-800 -mt-2">{gpsMsg}</p>}

      {/* Section 1: Survey Number & Land Details */}
      <div className="space-y-3 pt-1">
        <div className="text-xs font-bold text-[#111C16]">
          {roleType === 'farmer' ? xt.landDetailsSectionTitle : xt.surveyNoLabel}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className={roleType === 'provider' ? 'sm:col-span-2' : ''}>
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              {xt.surveyNoLabel}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.ADDR_SURVEY_MAX}
              value={surveyOrHouseNo}
              onChange={(e) => onSurveyOrHouseNoChange(e.target.value)}
              placeholder={
                roleType === 'farmer'
                  ? 'e.g., Survey No. 42/2, Hissa B'
                  : 'e.g., Plot 8 / Agro Depot No. 4'
              }
              className={`w-full bg-white border border-[#E2E8E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
            />
          </div>

          {roleType === 'farmer' && (
            <div>
              <label className="block text-xs font-medium text-[#111C16] mb-1">
                {xt.landAcresLabel}
              </label>
              <input
                type="text"
                maxLength={40}
                value={landAcres}
                onChange={(e) => onLandAcresChange(e.target.value)}
                placeholder="e.g., 4.5 Acres"
                className={`w-full bg-white border border-[#E2E8E4] rounded-lg font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {LAND_ACRE_QUICK_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onLandAcresChange(opt)}
                    className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      landAcres.trim().toLowerCase() === opt.toLowerCase()
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-[#F7F9F7] text-[#4A5951] border-[#E2E8E4] hover:text-[#111C16]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {roleType === 'farmer' && (
            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-medium text-[#111C16]">
                  {xt.cropAccessLabel}
                </label>
                <VoiceMicButton
                  compact
                  language={language}
                  currentValue={landCropAccess}
                  onTextChange={onLandCropAccessChange}
                  maxLength={75}
                />
              </div>
              <input
                type="text"
                maxLength={75}
                value={landCropAccess}
                onChange={(e) => onLandCropAccessChange(e.target.value)}
                placeholder="e.g., Paddy / Sugarcane · Borewell · Mud road access for tractor"
                className={`w-full bg-white border border-[#E2E8E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
              />
            </div>
          )}
        </div>
      </div>

      {/* Section 2: Village, Taluk, District, Pincode & Landmark */}
      <div className="space-y-3 pt-4 border-t border-[#E2E8E4]">
        <div className="text-xs font-bold text-[#111C16]">{xt.villageSectionTitle}</div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              {xt.villageLabel} *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={BLUEPRINT_LIMITS.ADDR_VILLAGE_MAX}
              value={village}
              onChange={(e) => onVillageChange(e.target.value)}
              placeholder="e.g., Halehalli Gram Panchayat"
              className={`w-full bg-white border border-[#E2E8E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              {xt.talukLabel}
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.ADDR_TALUK_MAX}
              value={taluk}
              onChange={(e) => onTalukChange(e.target.value)}
              placeholder="e.g., Pandavapura Taluk"
              className={`w-full bg-white border border-[#E2E8E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              {xt.districtLabel} *
            </label>
            <select
              value={district}
              onChange={(e) => onDistrictChange(e.target.value)}
              className={`w-full bg-white border border-[#E2E8E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
            >
              {LOCATION_HUBS.map((h) => (
                <option key={h.district} value={h.district}>
                  {h.district} ({h.name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              {xt.pincodeLabel}
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={pincode}
              onChange={(e) => onPincodeChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              placeholder="e.g., 571401"
              className={`w-full bg-white border border-[#E2E8E4] rounded-lg font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
            />
          </div>

          <div className="sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-medium text-[#111C16]">
                {xt.landmarkLabel}
              </label>
              <VoiceMicButton
                compact
                language={language}
                currentValue={landmark}
                onTextChange={onLandmarkChange}
                maxLength={BLUEPRINT_LIMITS.ADDR_LANDMARK_MAX}
              />
            </div>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.ADDR_LANDMARK_MAX}
              value={landmark}
              onChange={(e) => onLandmarkChange(e.target.value)}
              placeholder="e.g., Near Hanuman Temple / Dairy Road / Main Gate"
              className={`w-full bg-white border border-[#E2E8E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
            />
          </div>
        </div>
      </div>

      {/* Section 3: Save Address As (Delivery-style Nickname) */}
      <div className="space-y-2.5 pt-4 border-t border-[#E2E8E4]">
        <div>
          <label className="block text-xs font-bold text-[#111C16]">
            {roleType === 'provider' ? xt.addressLabelTitle : xt.saveAsLabel}
          </label>
          <p className="text-[11px] text-[#4A5951] mt-0.5">{xt.saveAsHint}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {presets.map((p) => {
            const active = !customMode && label === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setCustomMode(false);
                  onLabelChange(p);
                }}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-[#F7F9F7] text-[#111C16] border-[#E2E8E4] hover:bg-white'
                }`}
              >
                {p}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setCustomMode(true);
              if (presets.includes(label)) {
                onLabelChange('');
              }
              setTimeout(() => labelInputRef.current?.focus(), 0);
            }}
            className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              customMode || !presets.includes(label)
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-[#F7F9F7] text-[#111C16] border-[#E2E8E4] hover:bg-white'
            }`}
          >
            {xt.otherPresetLabel}
          </button>
        </div>

        {(customMode || !presets.includes(label)) && (
          <input
            ref={labelInputRef}
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.ADDR_LABEL_MAX}
            value={label}
            onChange={(e) => onLabelChange(e.target.value)}
            placeholder={
              roleType === 'farmer'
                ? 'e.g., East Borewell Field, Riverbank Plot'
                : 'e.g., Branch Yard, Village Shed'
            }
            className={`w-full bg-white border border-[#E2E8E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 ${inputPad}`}
          />
        )}
      </div>

      {/* Live Dispatch Address Preview */}
      {village.trim().length > 0 && (
        <div className="p-3 bg-[#F7F9F7] border border-[#E2E8E4] rounded-xl space-y-1">
          <div className="text-[11px] font-semibold text-[#4A5951]">{xt.addressPreviewLabel}</div>
          <p className="text-xs font-medium text-[#111C16] leading-relaxed">{previewAddress}</p>
          {previewLandNote && (
            <p className="text-[11px] font-medium text-emerald-800">{previewLandNote}</p>
          )}
        </div>
      )}
    </div>
  );
}
