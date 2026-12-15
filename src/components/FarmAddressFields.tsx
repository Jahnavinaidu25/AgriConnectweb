import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, LocateFixed, MapPin } from 'lucide-react';
import {
  INDIA_STATES,
  KARNATAKA_DISTRICTS,
  LOCATION_HUBS,
  isKarnatakaDistrict,
} from '../data/catalog';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import {
  BLUEPRINT_LIMITS,
  PreferredLanguage,
  UserRole,
  formatSavedAddress,
} from '../types/marketplace';
import { LocationSearchResult } from '../utils/geolocation';
import { FarmLocationPickerMap } from './LiveTrackingMap';
import { VoiceMicButton } from './VoiceInputControl';

export const FARMER_LABEL_PRESETS = ['Home Farm', 'Main Field', 'Leased Plot'] as const;
export const PROVIDER_LABEL_PRESETS = ['Main Depot', 'Tractor Yard', 'Garage'] as const;

interface FarmAddressFieldsProps {
  roleType: UserRole;
  language: PreferredLanguage;
  t?: TranslationBundle;
  label: string;
  onLabelChange: (val: string) => void;
  stateName: string;
  onStateNameChange: (val: string) => void;
  district: string;
  onDistrictChange: (val: string) => void;
  village: string;
  onVillageChange: (val: string) => void;
  fullAddress: string;
  onFullAddressChange: (val: string) => void;
  gpsCoords: { lat: number; lng: number } | null;
  gpsLoading: boolean;
  gpsMsg: string | null;
  gpsError?: string | null;
  gpsConfirmed?: boolean;
  resolvingAddress?: boolean;
  onAttachGps: () => void;
  onMapCoordsChange?: (coords: { lat: number; lng: number }) => void;
  onSelectMapPlace?: (place: LocationSearchResult) => void;
  onConfirmMapLocation?: () => void;
  compact?: boolean;
}

export function FarmAddressFields({
  roleType,
  language,
  t,
  label,
  onLabelChange,
  stateName,
  onStateNameChange,
  district,
  onDistrictChange,
  village,
  onVillageChange,
  fullAddress,
  onFullAddressChange,
  gpsCoords,
  gpsLoading,
  gpsMsg,
  gpsError,
  gpsConfirmed = false,
  resolvingAddress = false,
  onAttachGps,
  onMapCoordsChange,
  onSelectMapPlace,
  onConfirmMapLocation,
  compact = false,
}: FarmAddressFieldsProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const presets: readonly string[] =
    roleType === 'provider' ? PROVIDER_LABEL_PRESETS : FARMER_LABEL_PRESETS;
  const isPresetSelected = presets.includes(label);
  const [customMode, setCustomMode] = useState(!isPresetSelected);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const labelInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveState = stateName || 'Karnataka';
  const isKarnataka = effectiveState === 'Karnataka';

  const handleStateSelect = (nextState: string) => {
    onStateNameChange(nextState);
    if (nextState === 'Karnataka' && !isKarnatakaDistrict(district)) {
      onDistrictChange('Mandya');
    } else if (nextState !== 'Karnataka' && isKarnatakaDistrict(district)) {
      onDistrictChange('');
    }
  };

  const selectedHub =
    LOCATION_HUBS.find((h) => h.district.toLowerCase() === district.trim().toLowerCase()) ??
    LOCATION_HUBS[0];

  const previewAddress = formatSavedAddress({
    label: label.trim() || presets[0],
    state: effectiveState,
    village,
    fullAddress,
    district: district || selectedHub.district,
  });

  const inputPad = compact ? 'px-3 py-2 text-xs' : 'px-3 py-2.5 text-sm';
  const inputThemeClass =
    'w-full bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700/25 focus:border-emerald-700 dark:focus:border-emerald-500';

  const mapLat = gpsCoords?.lat ?? selectedHub.lat;
  const mapLng = gpsCoords?.lng ?? selectedHub.lng;
  const shouldRenderMap = Boolean(onMapCoordsChange) && (Boolean(gpsCoords) || showMapPicker);

  return (
    <div className="space-y-5">
      {/* Location Pin Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
            <MapPin className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF] flex flex-wrap items-center gap-1.5">
              <span>
                {district.trim() || selectedHub.district} · {effectiveState}
              </span>
              {gpsConfirmed && gpsCoords && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{xt.locationConfirmedBadge}</span>
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3] font-mono-num mt-0.5">
              {gpsCoords
                ? `${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lng.toFixed(5)}`
                : xt.gpsNotPinnedHint}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onMapCoordsChange && !gpsCoords && (
            <button
              type="button"
              onClick={() => {
                setShowMapPicker((prev) => !prev);
                if (!showMapPicker) {
                  onMapCoordsChange({ lat: selectedHub.lat, lng: selectedHub.lng });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium bg-white dark:bg-[#16221B] border border-[#E2E8E4] dark:border-[#26362C] text-[#111C16] dark:text-[#EDF5EF] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{t?.mapTracking.trackOnMap ?? 'Map'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={gpsLoading}
            onClick={() => {
              setShowMapPicker(true);
              onAttachGps();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg disabled:opacity-50 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>{gpsLoading ? xt.gpsDetecting : xt.detectLocationBtn}</span>
          </button>
        </div>
      </div>

      {gpsMsg && (
        <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 -mt-2">{gpsMsg}</p>
      )}

      {gpsError && (
        <div
          role="alert"
          className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-lg text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 -mt-2"
        >
          <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Searchable Interactive Map Picker */}
      {shouldRenderMap && onMapCoordsChange && t && (
        <FarmLocationPickerMap
          t={t}
          language={language}
          lat={mapLat}
          lng={mapLng}
          label={label.trim() || presets[0]}
          confirmed={gpsConfirmed}
          resolvingAddress={resolvingAddress}
          onCoordsChange={onMapCoordsChange}
          onSelectPlace={onSelectMapPlace}
          onConfirmLocation={onConfirmMapLocation}
        />
      )}

      {/* Section 1: State & District */}
      <div className="space-y-3 pt-1">
        <div className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">
          {xt.landDetailsSectionTitle}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
              {xt.stateLabel} *
            </label>
            <select
              value={effectiveState}
              onChange={(e) => handleStateSelect(e.target.value)}
              className={`${inputThemeClass} ${inputPad}`}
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
              {xt.districtLabel} *
            </label>
            {isKarnataka ? (
              <>
                <select
                  required
                  value={isKarnatakaDistrict(district) ? district : ''}
                  onChange={(e) => onDistrictChange(e.target.value)}
                  className={`${inputThemeClass} ${inputPad}`}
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
                <p className="text-[10px] text-[#4A5951] dark:text-[#9BB0A3] mt-1">
                  {xt.karnatakaDistrictsHint}
                </p>
              </>
            ) : (
              <input
                type="text"
                required
                minLength={2}
                maxLength={BLUEPRINT_LIMITS.DISTRICT_MAX}
                value={district}
                onChange={(e) => onDistrictChange(e.target.value)}
                placeholder={xt.districtPlaceholderOther}
                className={`${inputThemeClass} ${inputPad}`}
              />
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Village / Town & Full Address */}
      <div className="space-y-3 pt-4 border-t border-[#E2E8E4] dark:border-[#26362C]">
        <div className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">
          {xt.villageSectionTitle}
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1">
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
              className={`${inputThemeClass} ${inputPad}`}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
                {xt.fullAddressLabel} *
              </label>
              <VoiceMicButton
                compact
                language={language}
                currentValue={fullAddress}
                onTextChange={onFullAddressChange}
                maxLength={BLUEPRINT_LIMITS.ADDRESS_MAX}
              />
            </div>
            <textarea
              rows={2}
              required
              minLength={2}
              maxLength={BLUEPRINT_LIMITS.ADDRESS_MAX}
              value={fullAddress}
              onChange={(e) => onFullAddressChange(e.target.value)}
              placeholder={xt.fullAddressPlaceholder}
              className={`${inputThemeClass} ${inputPad} resize-none`}
            />
          </div>
        </div>
      </div>

      {/* Section 3: Save Address As (Nickname) */}
      <div className="space-y-2.5 pt-4 border-t border-[#E2E8E4] dark:border-[#26362C]">
        <div>
          <label className="block text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">
            {roleType === 'provider' ? xt.addressLabelTitle : xt.saveAsLabel}
          </label>
          <p className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">{xt.saveAsHint}</p>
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
                    : 'bg-[#F7F9F7] dark:bg-[#101914] text-[#111C16] dark:text-[#EDF5EF] border-[#E2E8E4] dark:border-[#26362C] hover:bg-white dark:hover:bg-[#16221B]'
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
                : 'bg-[#F7F9F7] dark:bg-[#101914] text-[#111C16] dark:text-[#EDF5EF] border-[#E2E8E4] dark:border-[#26362C] hover:bg-white dark:hover:bg-[#16221B]'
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
            className={`${inputThemeClass} ${inputPad}`}
          />
        )}
      </div>

      {/* Live Dispatch Address Preview */}
      {(village.trim().length > 0 || fullAddress.trim().length > 0) && (
        <div className="p-3 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl space-y-1">
          <div className="text-[11px] font-semibold text-[#4A5951] dark:text-[#9BB0A3]">
            {xt.addressPreviewLabel}
          </div>
          <p className="text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] leading-relaxed">
            {previewAddress}
          </p>
        </div>
      )}
    </div>
  );
}
