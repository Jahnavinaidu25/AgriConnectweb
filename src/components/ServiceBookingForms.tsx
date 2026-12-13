import { Check, LocateFixed, Lock, MapPin, Plus, ShieldCheck } from 'lucide-react';
import { EXTRA_TRANSLATIONS } from '../data/extraTranslations';
import { TranslationBundle } from '../data/i18n';
import {
  PreferredLanguage,
  PriceUnit,
  SavedAddress,
  ServiceBookingDetails,
  ServiceBookingType,
  ServiceListing,
  formatSavedAddress,
} from '../types/marketplace';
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

  if (bookingType === 'tractor') {
    return (
      <div className="bg-white border border-emerald-700/25 rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
            Tractor Booking Details
          </span>
          {service.horsepower ? (
            <span className="text-[11px] font-semibold text-[#4A5951]">
              {service.horsepower} HP Listed
            </span>
          ) : null}
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Tractor Type *
          </label>
          <select
            value={state.tractorType}
            onChange={(e) => onChangeState({ tractorType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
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
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              Specify Tractor Model / HP *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.tractorTypeCustom}
              onChange={(e) => onChangeState({ tractorTypeCustom: e.target.value })}
              placeholder="e.g., 55 HP 4WD with 7-ft Rotavator"
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm"
            />
          </div>
        )}
      </div>
    );
  }

  if (bookingType === 'machinery') {
    return (
      <div className="bg-white border border-emerald-700/25 rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
            Machinery Rental Details
          </span>
          <span className="text-[11px] font-medium text-[#4A5951]">{service.categoryName}</span>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Machine Type *
          </label>
          <select
            value={state.machineType}
            onChange={(e) => onChangeState({ machineType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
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
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              Specify Machine Name / Attachment *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.machineTypeCustom}
              onChange={(e) => onChangeState({ machineTypeCustom: e.target.value })}
              placeholder="e.g., Chaff cutter, post-hole digger, or trencher"
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm"
            />
          </div>
        )}
      </div>
    );
  }

  if (bookingType === 'labour') {
    return (
      <div className="bg-white border border-emerald-700/25 rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
            Labour Crew Details
          </span>
          <span className="text-[11px] font-medium text-[#4A5951]">Team Booking</span>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Number of Workers Needed *
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease workers"
              onClick={() => stepWorkers(-1)}
              className="w-10 h-10 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg font-bold text-[#111C16] hover:bg-slate-100 cursor-pointer shrink-0"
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
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-center font-mono-num"
            />
            <button
              type="button"
              aria-label="Increase workers"
              onClick={() => stepWorkers(1)}
              className="w-10 h-10 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg font-bold text-[#111C16] hover:bg-slate-100 cursor-pointer shrink-0"
            >
              +
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Work Type *
          </label>
          <select
            value={state.workType}
            onChange={(e) => onChangeState({ workType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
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
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              Specify Farm Work *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.workTypeCustom}
              onChange={(e) => onChangeState({ workTypeCustom: e.target.value })}
              placeholder="e.g., Banana desuckering or ginger bed mulching"
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm"
            />
          </div>
        )}
      </div>
    );
  }

  if (bookingType === 'harvester') {
    return (
      <div className="bg-white border border-emerald-700/25 rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
            Harvester Booking Details
          </span>
          <span className="text-[11px] font-medium text-[#4A5951]">Crop & Acreage</span>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Crop Type *
          </label>
          <select
            value={state.cropType}
            onChange={(e) => onChangeState({ cropType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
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
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              Enter Crop Name *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.cropTypeCustom}
              onChange={(e) => onChangeState({ cropTypeCustom: e.target.value })}
              placeholder="e.g., Green gram, sunflower, or jowar"
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm"
            />
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Land Area to Harvest (Acres) *
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease acres"
              onClick={() => stepLand(-0.5)}
              className="w-10 h-10 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg font-bold text-[#111C16] hover:bg-slate-100 cursor-pointer shrink-0"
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
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-center font-mono-num"
            />
            <button
              type="button"
              aria-label="Increase acres"
              onClick={() => stepLand(0.5)}
              className="w-10 h-10 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg font-bold text-[#111C16] hover:bg-slate-100 cursor-pointer shrink-0"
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
      <div className="bg-white border border-emerald-700/25 rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
            Spraying Service Details
          </span>
          <span className="text-[11px] font-medium text-[#4A5951]">Drone & Sprayer</span>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Spraying Type *
          </label>
          <select
            value={state.sprayingType}
            onChange={(e) => onChangeState({ sprayingType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
          >
            {SPRAYING_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Crop Type *
          </label>
          <select
            value={state.cropType}
            onChange={(e) => onChangeState({ cropType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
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
            <label className="block text-xs font-medium text-[#111C16] mb-1">
              Enter Crop Name *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={state.cropTypeCustom}
              onChange={(e) => onChangeState({ cropTypeCustom: e.target.value })}
              placeholder="e.g., Chilli, cotton, or tomato"
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm"
            />
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Land Area to Spray (Acres) *
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease spray acres"
              onClick={() => stepLand(-0.5)}
              className="w-10 h-10 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg font-bold text-[#111C16] hover:bg-slate-100 cursor-pointer shrink-0"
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
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-center font-mono-num"
            />
            <button
              type="button"
              aria-label="Increase spray acres"
              onClick={() => stepLand(0.5)}
              className="w-10 h-10 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg font-bold text-[#111C16] hover:bg-slate-100 cursor-pointer shrink-0"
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
      <div className="bg-white border border-emerald-700/25 rounded-lg p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
            Irrigation Service Details
          </span>
          <span className="text-[11px] font-medium text-[#4A5951]">Water Setup</span>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Irrigation Type *
          </label>
          <select
            value={state.irrigationType}
            onChange={(e) => onChangeState({ irrigationType: e.target.value })}
            className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
          >
            {IRRIGATION_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#111C16] mb-1">
            Field Area (Acres)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={state.landArea}
            onChange={(e) => handleLandChange(e.target.value)}
            placeholder="e.g., 2.5"
            className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm font-mono-num"
          />
        </div>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="block text-xs font-medium text-[#111C16]">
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
            className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm resize-none"
          />
        </div>
      </div>
    );
  }

  // Tailored requirements for Soil Testing, Seeds, Cold Storage, Crop Sales, Cattle Sales
  return (
    <div className="bg-white border border-emerald-700/25 rounded-lg p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
          {service.categoryName} Details
        </span>
      </div>
      <div>
        <label className="block text-xs font-medium text-[#111C16] mb-1">
          Crop / Produce / Sample Focus
        </label>
        <select
          value={state.cropType}
          onChange={(e) => onChangeState({ cropType: e.target.value })}
          className="w-full px-3 py-2.5 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm text-[#111C16]"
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
          className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm"
        />
      )}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <label className="block text-xs font-medium text-[#111C16]">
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
          className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#E2E8E4] rounded-lg text-sm resize-none"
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
  serviceLocation: string;
  farmerLat?: number;
  farmerLng?: number;
  locationPermissionGranted: boolean;
  capturingGps: boolean;
  gpsLocationMsg: string | null;
  onOpenAddressBook: () => void;
  onSelectAddressCard: (addr: SavedAddress) => void;
  onChangeServiceLocation: (val: string) => void;
  onToggleLocationPermission: (granted: boolean) => void;
  onCaptureGps: () => void;
}

export function LocationPermissionSection({
  t,
  language,
  farmerAddresses,
  selectedBookingAddressId,
  serviceLocation,
  farmerLat,
  farmerLng,
  locationPermissionGranted,
  capturingGps,
  gpsLocationMsg,
  onOpenAddressBook,
  onSelectAddressCard,
  onChangeServiceLocation,
  onToggleLocationPermission,
  onCaptureGps,
}: LocationPermissionSectionProps) {
  const xt = EXTRA_TRANSLATIONS[language];
  const hasCoords = typeof farmerLat === 'number' && typeof farmerLng === 'number';

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-[#111C16]">
          {t.bookingModal.farmLocation} *
        </label>
        <button
          type="button"
          onClick={onOpenAddressBook}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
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
                    ? 'border-emerald-700 bg-emerald-50 ring-1 ring-emerald-700'
                    : 'border-[#E2E8E4] bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#111C16]">{addr.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                </div>
                <p className="text-[11px] text-[#4A5951] mt-0.5 line-clamp-2">
                  {formatSavedAddress(addr)}
                </p>
                {addr.landAreaNote && (
                  <p className="text-[10px] font-medium text-emerald-800 mt-0.5">
                    {addr.landAreaNote}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#4A5951] flex items-center gap-1">
            <MapPin className="w-3 h-3 text-emerald-700" />
            Manual Village / Survey Location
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
          className="w-full px-3 py-2.5 bg-white border border-[#E2E8E4] rounded-lg text-sm"
        />
      </div>

      {/* Permission-Gated GPS Sharing Box */}
      <div className="bg-white border border-[#E2E8E4] rounded-lg p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={capturingGps}
            onClick={onCaptureGps}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 border border-emerald-700/30 rounded-md text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer min-h-[34px]"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>{capturingGps ? xt.gpsDetecting : xt.useMyFieldLocationBtn}</span>
          </button>
          {hasCoords && (
            <span className="text-[11px] font-mono-num text-[#4A5951]">
              {farmerLat.toFixed(4)}, {farmerLng.toFixed(4)}
            </span>
          )}
        </div>

        <label className="flex items-start gap-2 text-xs text-[#111C16] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={locationPermissionGranted}
            onChange={(e) => onToggleLocationPermission(e.target.checked)}
            className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
          />
          <span className="leading-snug">{xt.shareExactGpsCheckbox}</span>
        </label>

        <div
          className={`flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1.5 rounded-md ${
            locationPermissionGranted && hasCoords
              ? 'bg-emerald-50 text-emerald-900'
              : 'bg-slate-50 text-[#4A5951]'
          }`}
        >
          {locationPermissionGranted && hasCoords ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>{xt.gpsSharedAllowedNotice}</span>
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5 text-[#4A5951] shrink-0" />
              <span>{xt.gpsPrivateNotice}</span>
            </>
          )}
        </div>

        {gpsLocationMsg && (
          <p className="text-[11px] font-medium text-emerald-800">{gpsLocationMsg}</p>
        )}
      </div>
    </div>
  );
}
