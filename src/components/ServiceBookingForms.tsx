import { useState } from 'react';
import {
  AlertCircle,
  Check,
  LocateFixed,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
} from 'lucide-react';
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
  PriceUnit,
  SavedAddress,
  ServiceBookingDetails,
  ServiceBookingType,
  ServiceListing,
  formatSavedAddress,
} from '../types/marketplace';
import { FarmLocationPickerMap } from './LiveTrackingMap';
import { VoiceMicButton } from './VoiceInputControl';

export interface ServiceFormState {
  tractorType: string;
  tractorTypeCustom: string;
  machineType: string;
  machineTypeCustom: string;
  workerCount: string;
  workType: string;
  workTypeCustom: string;
  cropType: string;
  cropTypeCustom: string;
  landArea: string;
  sprayingType: string;
  irrigationType: string;
  requirements: string;
  locationPermissionGranted: boolean;
}

const TRACTOR_TYPE_OPTIONS = [
  'Mini Tractor (18–28 HP)',
  '35 HP Tractor',
  '45 HP Tractor',
  '50 HP Tractor',
  '60+ HP Heavy Tractor',
  'Other / Custom',
];

const MACHINE_TYPE_OPTIONS = [
  'JCB 3DX Excavator',
  'Laser Land Leveller',
  'Rotavator / Cultivator',
  'Seed Drill & Planter',
  'Multi-Crop Thresher',
  'Borewell Rig / Compressor',
  'Power Weeder',
  'Other / Custom',
];

const WORK_TYPE_OPTIONS = [
  'Paddy Transplanting',
  'Crop Harvesting',
  'Weeding & Field Clearing',
  'Pruning & Orchard Care',
  'Bunding & Irrigation Ditching',
  'Loading & Bagging',
  'Other / Custom',
];

const CROP_TYPE_OPTIONS = [
  'Paddy / Rice',
  'Wheat',
  'Maize / Corn',
  'Ragi / Millet',
  'Sugarcane',
  'Pulses / Soy',
  'Vegetables / Horticulture',
  'Coconut / Arecanut / Orchard',
  'Other / Custom',
];

const SPRAYING_TYPE_OPTIONS = [
  'Drone Pesticide Spray',
  'Foliar Fertilizer Spray',
  'Herbicide / Weed Spray',
  'Fungicide Spray',
  'Tractor Boom / Power Spray',
];

const IRRIGATION_TYPE_OPTIONS = [
  'Drip Irrigation Setup',
  'Sprinkler System Setup',
  'Solar Water Pump',
  'Submersible Pump Fitting',
  'Pipeline & Valve Repair',
];

function matchPresetOrOther(raw: string | undefined, options: string[], fallback: string): {
  selected: string;
  custom: string;
} {
  const clean = (raw || '').trim();
  if (!clean) return { selected: fallback, custom: '' };
  const exact = options.find((opt) => opt.toLowerCase() === clean.toLowerCase());
  if (exact) return { selected: exact, custom: '' };
  const partial = options.find(
    (opt) =>
      opt !== 'Other / Custom' &&
      (opt.toLowerCase().includes(clean.toLowerCase()) ||
        clean.toLowerCase().includes(opt.split(' ')[0].toLowerCase())),
  );
  if (partial) return { selected: partial, custom: '' };
  return { selected: 'Other / Custom', custom: clean };
}

export function createInitialServiceFormState(
  svc: ServiceListing,
  hasSavedCoords: boolean,
): ServiceFormState {
  const tractorMatch = matchPresetOrOther(
    svc.tractorCategory || (svc.horsepower ? `${svc.horsepower} HP Tractor` : svc.title),
    TRACTOR_TYPE_OPTIONS,
    '45 HP Tractor',
  );
  const machineMatch = matchPresetOrOther(
    svc.subcategory || svc.title,
    MACHINE_TYPE_OPTIONS,
    'JCB 3DX Excavator',
  );
  const workMatch = matchPresetOrOther(
    svc.subcategory,
    WORK_TYPE_OPTIONS,
    'Paddy Transplanting',
  );
  const workerDigits = svc.title.match(/(\d+)\s*worker/i)?.[1];
  const workerCount = workerDigits ? String(Math.min(200, Math.max(1, Number(workerDigits)))) : '6';

  const sprayMatch = matchPresetOrOther(
    svc.subcategory,
    SPRAYING_TYPE_OPTIONS,
    'Drone Pesticide Spray',
  );
  const irrigationMatch = matchPresetOrOther(
    svc.subcategory,
    IRRIGATION_TYPE_OPTIONS,
    'Drip Irrigation Setup',
  );

  return {
    tractorType: tractorMatch.selected,
    tractorTypeCustom: tractorMatch.custom,
    machineType: machineMatch.selected,
    machineTypeCustom: machineMatch.custom,
    workerCount,
    workType: workMatch.selected,
    workTypeCustom: workMatch.custom,
    cropType: 'Paddy / Rice',
    cropTypeCustom: '',
    landArea: '1',
    sprayingType: sprayMatch.selected === 'Other / Custom' ? SPRAYING_TYPE_OPTIONS[0] : sprayMatch.selected,
    irrigationType:
      irrigationMatch.selected === 'Other / Custom'
        ? IRRIGATION_TYPE_OPTIONS[0]
        : irrigationMatch.selected,
    requirements: '',
    locationPermissionGranted: hasSavedCoords,
  };
}

export function buildServiceDetailsPayload(
  bookingType: ServiceBookingType,
  state: ServiceFormState,
  quantity: number,
  rateUnit: PriceUnit,
): { serviceDetails: ServiceBookingDetails | undefined; validationError: string | null } {
  const parsedLand = Number(state.landArea);
  const safeLand = Number.isFinite(parsedLand) ? Math.round(parsedLand * 10) / 10 : 0;
  const parsedWorkers = parseInt(state.workerCount, 10);
  const durationLabel = `${quantity} ${rateUnit}${quantity === 1 ? '' : 's'}`;

  const resolvedCrop =
    state.cropType === 'Other / Custom' ? state.cropTypeCustom.trim() : state.cropType.trim();

  if (bookingType === 'tractor') {
    const resolvedTractor =
      state.tractorType === 'Other / Custom'
        ? state.tractorTypeCustom.trim()
        : state.tractorType.trim();
    if (!resolvedTractor) {
      return { serviceDetails: undefined, validationError: 'Please specify the tractor type.' };
    }
    return {
      serviceDetails: {
        tractorType: resolvedTractor,
        durationText: durationLabel,
      },
      validationError: null,
    };
  }

  if (bookingType === 'machinery') {
    const resolvedMachine =
      state.machineType === 'Other / Custom'
        ? state.machineTypeCustom.trim()
        : state.machineType.trim();
    if (!resolvedMachine) {
      return { serviceDetails: undefined, validationError: 'Please specify the machine type.' };
    }
    return {
      serviceDetails: {
        machineType: resolvedMachine,
        durationText: durationLabel,
      },
      validationError: null,
    };
  }

  if (bookingType === 'labour') {
    const resolvedWork =
      state.workType === 'Other / Custom' ? state.workTypeCustom.trim() : state.workType.trim();
    if (!Number.isFinite(parsedWorkers) || parsedWorkers < 1 || parsedWorkers > 200) {
      return {
        serviceDetails: undefined,
        validationError: 'Please enter between 1 and 200 workers.',
      };
    }
    if (!resolvedWork) {
      return { serviceDetails: undefined, validationError: 'Please select or enter the work type.' };
    }
    return {
      serviceDetails: {
        workerCount: parsedWorkers,
        workType: resolvedWork,
        durationText: durationLabel,
      },
      validationError: null,
    };
  }

  if (bookingType === 'harvester') {
    if (!resolvedCrop) {
      return { serviceDetails: undefined, validationError: 'Please enter the crop type.' };
    }
    if (!Number.isFinite(safeLand) || safeLand < 0.5 || safeLand > 500) {
      return {
        serviceDetails: undefined,
        validationError: 'Please enter land area between 0.5 and 500 acres.',
      };
    }
    return {
      serviceDetails: {
        cropType: resolvedCrop,
        landArea: safeLand,
        durationText: durationLabel,
      },
      validationError: null,
    };
  }

  if (bookingType === 'spraying') {
    if (!state.sprayingType.trim()) {
      return { serviceDetails: undefined, validationError: 'Please select spraying type.' };
    }
    if (!resolvedCrop) {
      return { serviceDetails: undefined, validationError: 'Please enter the crop type.' };
    }
    if (!Number.isFinite(safeLand) || safeLand < 0.5 || safeLand > 500) {
      return {
        serviceDetails: undefined,
        validationError: 'Please enter land area between 0.5 and 500 acres.',
      };
    }
    return {
      serviceDetails: {
        sprayingType: state.sprayingType.trim(),
        cropType: resolvedCrop,
        landArea: safeLand,
      },
      validationError: null,
    };
  }

  if (bookingType === 'irrigation') {
    if (!state.irrigationType.trim()) {
      return { serviceDetails: undefined, validationError: 'Please select irrigation type.' };
    }
    const reqText = state.requirements.trim();
    if (reqText.length < 3) {
      return {
        serviceDetails: undefined,
        validationError: 'Please describe your irrigation requirements (pipe size, water source, or setup details).',
      };
    }
    return {
      serviceDetails: {
        irrigationType: state.irrigationType.trim(),
        requirements: reqText,
        ...(safeLand >= 0.5 ? { landArea: safeLand } : {}),
      },
      validationError: null,
    };
  }

  // 'other' categories (soil_testing, seeds, cold_storage, crop_sales, cattle_sales)
  const reqText = state.requirements.trim();
  return {
    serviceDetails: {
      ...(resolvedCrop ? { cropType: resolvedCrop } : {}),
      ...(reqText ? { requirements: reqText } : {}),
      durationText: durationLabel,
    },
    validationError: null,
  };
}

interface ServiceSpecificBookingFieldsProps {
  bookingType: ServiceBookingType;
  service: ServiceListing;
  state: ServiceFormState;
  language: PreferredLanguage;
  selectedRateUnit: PriceUnit;
  onChangeState: (patch: Partial<ServiceFormState>) => void;
  onSyncLandAreaToQuantity?: (acres: string) => void;
}

export function ServiceSpecificBookingFields({
  bookingType,
  service,
  state,
  language,
  selectedRateUnit,
  onChangeState,
  onSyncLandAreaToQuantity,
}: ServiceSpecificBookingFieldsProps) {
  const xt = EXTRA_TRANSLATIONS[language];

  const handleLandChange = (nextVal: string) => {
    const cleaned = nextVal.replace(/[^0-9.]/g, '');
    onChangeState({ landArea: cleaned });
    if (selectedRateUnit === 'acre' && onSyncLandAreaToQuantity) {
      onSyncLandAreaToQuantity(cleaned);
    }
  };

  const stepLand = (delta: number) => {
    const curr = parseFloat(state.landArea) || 1;
    const next = Math.min(500, Math.max(0.5, Math.round((curr + delta) * 10) / 10));
    const str = String(next);
    onChangeState({ landArea: str });
    if (selectedRateUnit === 'acre' && onSyncLandAreaToQuantity) {
      onSyncLandAreaToQuantity(str);
    }
  };

  const stepWorkers = (delta: number) => {
    const curr = parseInt(state.workerCount, 10) || 1;
    const next = Math.min(200, Math.max(1, curr + delta));
    onChangeState({ workerCount: String(next) });
  };

  const boxClass =
    'bg-white dark:bg-[#131D17] border border-emerald-700/25 dark:border-emerald-500/30 rounded-lg p-3.5 space-y-3';
  const headingClass =
    'text-xs font-bold text-emerald-900 dark:text-emerald-300 uppercase tracking-wide';
  const labelClass = 'block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] mb-1';
  const subLabelClass = 'text-[11px] font-medium text-[#4A5951] dark:text-[#9BB0A3]';
  const fieldClass =
    'w-full px-3 py-2.5 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500';
  const stepperBtnClass =
    'w-10 h-10 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg font-bold text-[#111C16] dark:text-[#EDF5EF] hover:bg-slate-100 dark:hover:bg-[#1E2E24] cursor-pointer shrink-0';

  if (bookingType === 'tractor') {
    return (
      <div className={boxClass}>
        <div className="flex items-center justify-between gap-2">
          <span className={headingClass}>Tractor Booking Details</span>
          {service.horsepower ? (
            <span className={subLabelClass}>{service.horsepower} HP Listed</span>
          ) : null}
        </div>
        <div>
          <label className={labelClass}>Tractor Type *</label>
          <select
            value={state.tractorType}
            onChange={(e) => onChangeState({ tractorType: e.target.value })}
            className={fieldClass}
          >
            {TRACTOR_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        {state.tractorType === 'Other / Custom' && (
          <div>
            <label className={labelClass}>Specify Tractor Model / HP *</label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.tractorTypeCustom}
              onChange={(e) => onChangeState({ tractorTypeCustom: e.target.value })}
              placeholder="e.g., 55 HP 4WD with 7-ft Rotavator"
              className={fieldClass}
            />
          </div>
        )}
      </div>
    );
  }

  if (bookingType === 'machinery') {
    return (
      <div className={boxClass}>
        <div className="flex items-center justify-between gap-2">
          <span className={headingClass}>Machinery Rental Details</span>
          <span className={subLabelClass}>{service.categoryName}</span>
        </div>
        <div>
          <label className={labelClass}>Machine Type *</label>
          <select
            value={state.machineType}
            onChange={(e) => onChangeState({ machineType: e.target.value })}
            className={fieldClass}
          >
            {MACHINE_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        {state.machineType === 'Other / Custom' && (
          <div>
            <label className={labelClass}>Specify Machine Name / Attachment *</label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.machineTypeCustom}
              onChange={(e) => onChangeState({ machineTypeCustom: e.target.value })}
              placeholder="e.g., Chaff cutter, post-hole digger, or trencher"
              className={fieldClass}
            />
          </div>
        )}
      </div>
    );
  }

  if (bookingType === 'labour') {
    return (
      <div className={boxClass}>
        <div className="flex items-center justify-between gap-2">
          <span className={headingClass}>Labour Crew Details</span>
          <span className={subLabelClass}>Team Booking</span>
        </div>
        <div>
          <label className={labelClass}>Number of Workers Needed *</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease workers"
              onClick={() => stepWorkers(-1)}
              className={stepperBtnClass}
            >
              -
            </button>
            <input
              type="text"
              inputMode="numeric"
              required
              value={state.workerCount}
              onChange={(e) => onChangeState({ workerCount: e.target.value.replace(/[^0-9]/g, '') })}
              onBlur={() => {
                const n = Math.min(200, Math.max(1, parseInt(state.workerCount, 10) || 1));
                onChangeState({ workerCount: String(n) });
              }}
              className={`${fieldClass} text-center font-mono-num py-2`}
            />
            <button
              type="button"
              aria-label="Increase workers"
              onClick={() => stepWorkers(1)}
              className={stepperBtnClass}
            >
              +
            </button>
          </div>
        </div>
        <div>
          <label className={labelClass}>Work Type *</label>
          <select
            value={state.workType}
            onChange={(e) => onChangeState({ workType: e.target.value })}
            className={fieldClass}
          >
            {WORK_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        {state.workType === 'Other / Custom' && (
          <div>
            <label className={labelClass}>Specify Farm Work *</label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.workTypeCustom}
              onChange={(e) => onChangeState({ workTypeCustom: e.target.value })}
              placeholder="e.g., Banana desuckering or ginger bed mulching"
              className={fieldClass}
            />
          </div>
        )}
      </div>
    );
  }

  if (bookingType === 'harvester') {
    return (
      <div className={boxClass}>
        <div className="flex items-center justify-between gap-2">
          <span className={headingClass}>Harvester Booking Details</span>
          <span className={subLabelClass}>Crop & Acreage</span>
        </div>
        <div>
          <label className={labelClass}>Crop Type *</label>
          <select
            value={state.cropType}
            onChange={(e) => onChangeState({ cropType: e.target.value })}
            className={fieldClass}
          >
            {CROP_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        {state.cropType === 'Other / Custom' && (
          <div>
            <label className={labelClass}>Enter Crop Name *</label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.cropTypeCustom}
              onChange={(e) => onChangeState({ cropTypeCustom: e.target.value })}
              placeholder="e.g., Green gram, sunflower, or jowar"
              className={fieldClass}
            />
          </div>
        )}
        <div>
          <label className={labelClass}>Land Area to Harvest (Acres) *</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease acres"
              onClick={() => stepLand(-0.5)}
              className={stepperBtnClass}
            >
              -
            </button>
            <input
              type="text"
              inputMode="decimal"
              required
              value={state.landArea}
              onChange={(e) => handleLandChange(e.target.value)}
              onBlur={() => {
                const n = Math.min(500, Math.max(0.5, Math.round((parseFloat(state.landArea) || 1) * 10) / 10));
                handleLandChange(String(n));
              }}
              className={`${fieldClass} text-center font-mono-num py-2`}
            />
            <button
              type="button"
              aria-label="Increase acres"
              onClick={() => stepLand(0.5)}
              className={stepperBtnClass}
            >
              +
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (bookingType === 'spraying') {
    return (
      <div className={boxClass}>
        <div className="flex items-center justify-between gap-2">
          <span className={headingClass}>Spraying Service Details</span>
          <span className={subLabelClass}>Drone & Sprayer</span>
        </div>
        <div>
          <label className={labelClass}>Spraying Type *</label>
          <select
            value={state.sprayingType}
            onChange={(e) => onChangeState({ sprayingType: e.target.value })}
            className={fieldClass}
          >
            {SPRAYING_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Crop Type *</label>
          <select
            value={state.cropType}
            onChange={(e) => onChangeState({ cropType: e.target.value })}
            className={fieldClass}
          >
            {CROP_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        {state.cropType === 'Other / Custom' && (
          <div>
            <label className={labelClass}>Enter Crop Name *</label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.cropTypeCustom}
              onChange={(e) => onChangeState({ cropTypeCustom: e.target.value })}
              placeholder="e.g., Chilli, cotton, or tomato"
              className={fieldClass}
            />
          </div>
        )}
        <div>
          <label className={labelClass}>Land Area to Spray (Acres) *</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease spray acres"
              onClick={() => stepLand(-0.5)}
              className={stepperBtnClass}
            >
              -
            </button>
            <input
              type="text"
              inputMode="decimal"
              required
              value={state.landArea}
              onChange={(e) => handleLandChange(e.target.value)}
              onBlur={() => {
                const n = Math.min(500, Math.max(0.5, Math.round((parseFloat(state.landArea) || 1) * 10) / 10));
                handleLandChange(String(n));
              }}
              className={`${fieldClass} text-center font-mono-num py-2`}
            />
            <button
              type="button"
              aria-label="Increase spray acres"
              onClick={() => stepLand(0.5)}
              className={stepperBtnClass}
            >
              +
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (bookingType === 'irrigation') {
    return (
      <div className={boxClass}>
        <div className="flex items-center justify-between gap-2">
          <span className={headingClass}>Irrigation Service Details</span>
          <span className={subLabelClass}>Water Setup</span>
        </div>
        <div>
          <label className={labelClass}>Irrigation Type *</label>
          <select
            value={state.irrigationType}
            onChange={(e) => onChangeState({ irrigationType: e.target.value })}
            className={fieldClass}
          >
            {IRRIGATION_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Field Area (Acres)</label>
          <input
            type="text"
            inputMode="decimal"
            value={state.landArea}
            onChange={(e) => handleLandChange(e.target.value)}
            placeholder="e.g., 2.5"
            className={`${fieldClass} font-mono-num py-2`}
          />
        </div>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
              Irrigation Requirements (Water Source, Pipe / Pump HP) *
            </label>
            <VoiceMicButton
              compact
              language={language}
              currentValue={state.requirements}
              onTextChange={(val) => onChangeState({ requirements: val })}
              maxLength={300}
            />
          </div>
          <textarea
            rows={2}
            required
            minLength={3}
            maxLength={300}
            value={state.requirements}
            onChange={(e) => onChangeState({ requirements: e.target.value })}
            placeholder={`e.g., 5 HP borewell, 16mm drip lines for 2 acres (${xt.voiceSpeakBtn})`}
            className={`${fieldClass} resize-none py-2`}
          />
        </div>
      </div>
    );
  }

  // Tailored requirements for Soil Testing, Seeds, Cold Storage, Crop Sales, Cattle Sales
  return (
    <div className={boxClass}>
      <div className="flex items-center justify-between gap-2">
        <span className={headingClass}>{service.categoryName} Details</span>
      </div>
      <div>
        <label className={labelClass}>Crop / Produce / Sample Focus</label>
        <select
          value={state.cropType}
          onChange={(e) => onChangeState({ cropType: e.target.value })}
          className={fieldClass}
        >
          {CROP_TYPE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
      {state.cropType === 'Other / Custom' && (
        <input
          type="text"
          maxLength={80}
          value={state.cropTypeCustom}
          onChange={(e) => onChangeState({ cropTypeCustom: e.target.value })}
          placeholder="Specify crop, produce, or livestock type"
          className={`${fieldClass} py-2`}
        />
      )}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
            Specific Service Requirements (Optional)
          </label>
          <VoiceMicButton
            compact
            language={language}
            currentValue={state.requirements}
            onTextChange={(val) => onChangeState({ requirements: val })}
            maxLength={300}
          />
        </div>
        <textarea
          rows={2}
          maxLength={300}
          value={state.requirements}
          onChange={(e) => onChangeState({ requirements: e.target.value })}
          placeholder="e.g., Variety, storage days, sample count, or pickup instructions"
          className={`${fieldClass} resize-none py-2`}
        />
      </div>
    </div>
  );
}

interface LocationPermissionSectionProps {
  t: TranslationBundle;
  language: PreferredLanguage;
  farmerAddresses: SavedAddress[];
  selectedBookingAddressId: string;
  serviceState?: string;
  serviceDistrict?: string;
  serviceLocation: string;
  farmerLat?: number;
  farmerLng?: number;
  locationPermissionGranted: boolean;
  capturingGps: boolean;
  gpsLocationMsg: string | null;
  gpsError?: string | null;
  gpsConfirmed?: boolean;
  resolvingAddress?: boolean;
  onOpenAddressBook: () => void;
  onSelectAddressCard: (addr: SavedAddress) => void;
  onChangeServiceState?: (val: string) => void;
  onChangeServiceDistrict?: (val: string) => void;
  onChangeServiceLocation: (val: string) => void;
  onToggleLocationPermission: (granted: boolean) => void;
  onCaptureGps: () => void;
  onMapCoordsChange?: (coords: { lat: number; lng: number }) => void;
  onConfirmMapLocation?: () => void;
}

export function LocationPermissionSection({
  t,
  language,
  farmerAddresses,
  selectedBookingAddressId,
  serviceState = 'Karnataka',
  serviceDistrict = 'Mandya',
  serviceLocation,
  farmerLat,
  farmerLng,
  locationPermissionGranted,
  capturingGps,
  gpsLocationMsg,
  gpsError,
  gpsConfirmed = false,
  resolvingAddress = false,
  onOpenAddressBook,
  onSelectAddressCard,
  onChangeServiceState,
  onChangeServiceDistrict,
  onChangeServiceLocation,
  onToggleLocationPermission,
  onCaptureGps,
  onMapCoordsChange,
  onConfirmMapLocation,
}: LocationPermissionSectionProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const [showPickerMap, setShowPickerMap] = useState(false);
  const hasCoords = typeof farmerLat === 'number' && typeof farmerLng === 'number';
  const isKarnataka = serviceState === 'Karnataka';
  const fallbackHub =
    LOCATION_HUBS.find((h) => h.district.toLowerCase() === serviceDistrict.trim().toLowerCase()) ??
    LOCATION_HUBS[0];

  const handleStateChange = (nextState: string) => {
    onChangeServiceState?.(nextState);
    if (nextState === 'Karnataka' && !isKarnatakaDistrict(serviceDistrict)) {
      onChangeServiceDistrict?.('Mandya');
    } else if (nextState !== 'Karnataka' && isKarnatakaDistrict(serviceDistrict)) {
      onChangeServiceDistrict?.('');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-[#111C16] dark:text-[#EDF5EF]">
          {t.bookingModal.farmLocation} *
        </label>
        <button
          type="button"
          onClick={onOpenAddressBook}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{xt.addFarmAddressBtn}</span>
        </button>
      </div>

      {farmerAddresses.length > 0 && (
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
          {farmerAddresses.map((addr) => {
            const selected = selectedBookingAddressId === addr.id;
            return (
              <button
                key={addr.id}
                type="button"
                onClick={() => onSelectAddressCard(addr)}
                className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                  selected
                    ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/40 dark:ring-emerald-500'
                    : 'border-[#E2E8E4] dark:border-[#26362C] bg-white dark:bg-[#131D17] hover:bg-slate-50 dark:hover:bg-[#1A2820]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#111C16] dark:text-[#EDF5EF]">
                    {addr.label}
                  </span>
                  {selected && (
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3] mt-0.5 line-clamp-2">
                  {formatSavedAddress(addr)}
                </p>
                {addr.landAreaNote && (
                  <p className="text-[10px] font-medium text-emerald-800 dark:text-emerald-300 mt-0.5">
                    {addr.landAreaNote}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* State & Karnataka 31 Districts Selector */}
      {(onChangeServiceState || onChangeServiceDistrict) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-[#4A5951] dark:text-[#9BB0A3] mb-1">
              {xt.stateLabel}
            </label>
            <select
              value={serviceState}
              onChange={(e) => handleStateChange(e.target.value)}
              className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs text-[#111C16] dark:text-[#EDF5EF]"
            >
              {INDIA_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#4A5951] dark:text-[#9BB0A3] mb-1">
              {xt.districtLabel} *
            </label>
            {isKarnataka ? (
              <select
                required
                value={isKarnatakaDistrict(serviceDistrict) ? serviceDistrict : ''}
                onChange={(e) => onChangeServiceDistrict?.(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs text-[#111C16] dark:text-[#EDF5EF]"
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
                maxLength={BLUEPRINT_LIMITS.DISTRICT_MAX}
                value={serviceDistrict}
                onChange={(e) => onChangeServiceDistrict?.(e.target.value)}
                placeholder={xt.districtPlaceholderOther}
                className="w-full px-3 py-2 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-xs text-[#111C16] dark:text-[#EDF5EF]"
              />
            )}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#4A5951] dark:text-[#9BB0A3] flex items-center gap-1">
            <MapPin className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
            <span>
              {xt.villageLabel} / {xt.surveyNoLabel}
            </span>
          </span>
          <VoiceMicButton
            compact
            language={language}
            currentValue={serviceLocation}
            onTextChange={onChangeServiceLocation}
            maxLength={200}
          />
        </div>
        <input
          type="text"
          required
          minLength={2}
          maxLength={200}
          value={serviceLocation}
          onChange={(e) => onChangeServiceLocation(e.target.value)}
          placeholder="Survey no., village, taluk, or landmark"
          className="w-full px-3 py-2.5 bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg text-sm text-[#111C16] dark:text-[#EDF5EF] placeholder:text-slate-400 dark:placeholder:text-slate-500"
        />
      </div>

      {/* Live GPS Detection, Interactive Map Pin Adjustment & Permission Box */}
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={capturingGps}
              onClick={() => {
                setShowPickerMap(true);
                onCaptureGps();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-700/30 dark:border-emerald-500/40 rounded-md text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer min-h-[34px] disabled:opacity-50"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{capturingGps ? xt.gpsDetecting : xt.detectLocationBtn}</span>
            </button>

            {onMapCoordsChange && !hasCoords && (
              <button
                type="button"
                onClick={() => {
                  setShowPickerMap((prev) => !prev);
                  if (!showPickerMap) {
                    onMapCoordsChange({ lat: fallbackHub.lat, lng: fallbackHub.lng });
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F7F9F7] dark:bg-[#101914] border border-[#E2E8E4] dark:border-[#26362C] rounded-md text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] hover:bg-slate-100 dark:hover:bg-[#1E2E24] cursor-pointer min-h-[34px]"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{t.mapTracking.trackOnMap}</span>
              </button>
            )}
          </div>

          {hasCoords && (
            <span className="text-[11px] font-mono-num text-[#4A5951] dark:text-[#9BB0A3]">
              {farmerLat.toFixed(4)}, {farmerLng.toFixed(4)}
            </span>
          )}
        </div>

        {gpsError && (
          <div
            role="alert"
            className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-md text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5"
          >
            <AlertCircle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>{gpsError}</span>
          </div>
        )}

        {onMapCoordsChange && (hasCoords || showPickerMap) && (
          <FarmLocationPickerMap
            t={t}
            language={language}
            lat={hasCoords ? farmerLat : fallbackHub.lat}
            lng={hasCoords ? farmerLng : fallbackHub.lng}
            label={serviceLocation || serviceDistrict || t.mapTracking.farmerPinLabel}
            confirmed={gpsConfirmed}
            resolvingAddress={resolvingAddress}
            onCoordsChange={onMapCoordsChange}
            onConfirmLocation={onConfirmMapLocation}
            heightClass="h-[190px]"
          />
        )}

        <label className="flex items-start gap-2 text-xs text-[#111C16] dark:text-[#EDF5EF] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={locationPermissionGranted}
            onChange={(e) => onToggleLocationPermission(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 dark:border-[#26362C] text-emerald-700 focus:ring-emerald-700"
          />
          <span className="leading-snug">{xt.shareExactGpsCheckbox}</span>
        </label>

        <div
          className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-md ${
            locationPermissionGranted && hasCoords
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200'
              : 'bg-slate-50 dark:bg-[#101914] text-[#4A5951] dark:text-[#9BB0A3]'
          }`}
        >
          {locationPermissionGranted && hasCoords ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{xt.gpsSharedAllowedNotice}</span>
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5 text-[#4A5951] dark:text-[#9BB0A3] shrink-0" />
              <span>{xt.gpsPrivateNotice}</span>
            </>
          )}
        </div>

        {gpsLocationMsg && (
          <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
            {gpsLocationMsg}
          </p>
        )}
      </div>
    </div>
  );
}

