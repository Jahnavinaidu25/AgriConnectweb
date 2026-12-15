import {
  KARNATAKA_DISTRICTS,
  KARNATAKA_DISTRICT_HUBS,
  isKarnatakaDistrict,
  normalizeKarnatakaDistrict,
  normalizeStateName,
} from '../data/catalog';
import type { ListingType, PriceUnit, SavedAddress, UserRole } from '../types/marketplace';

export type RoleAuthMode = 'login' | 'register' | 'register_check' | 'sync';

export interface ResolveListingPriceInput {
  listingType: ListingType;
  priceInput?: string | number | null;
  pricePerHour?: string | number | null;
  pricePerAcre?: string | number | null;
  pricePerDay?: string | number | null;
  priceUnit: PriceUnit;
  fallbackPrice?: number;
}

function toNonNegativeRounded(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const num = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num);
}

/**
 * Equipment listings do NOT require a primary or daily price: when omitted or 0,
 * price resolves cleanly to 0 ("Price on request"). Non-equipment services still
 * resolve entered rates or an explicit positive fallback when supplied.
 */
export function resolveListingPrice(input: ResolveListingPriceInput): number {
  const primary = toNonNegativeRounded(input.priceInput);
  const hr = toNonNegativeRounded(input.pricePerHour);
  const ac = toNonNegativeRounded(input.pricePerAcre);
  const day = toNonNegativeRounded(input.pricePerDay);

  if (input.priceUnit === 'hour' && hr > 0) return hr;
  if (input.priceUnit === 'acre' && ac > 0) return ac;
  if (input.priceUnit === 'day' && day > 0) return day;
  if (primary > 0) return primary;
  if (hr > 0) return hr;
  if (ac > 0) return ac;
  if (day > 0) return day;

  if (input.listingType === 'tractor') {
    return 0;
  }
  return toNonNegativeRounded(input.fallbackPrice ?? 0);
}

export function isPriceOnRequest(price: number | null | undefined): boolean {
  return !(typeof price === 'number' && Number.isFinite(price) && price > 0);
}

export interface RoleAuthCheckInput {
  existingRole?: UserRole | null;
  requestedRole: UserRole;
  mode: RoleAuthMode;
}

export interface RoleAuthCheckResult {
  ok: boolean;
  code?: 'ROLE_MISMATCH' | 'DUPLICATE_REGISTRATION' | 'ACCOUNT_NOT_FOUND';
  message?: string;
}

export function roleDisplayLabel(role: UserRole): string {
  return role === 'provider' ? 'Service Provider' : 'Farmer';
}

export function validateRoleAuthAttempt(input: RoleAuthCheckInput): RoleAuthCheckResult {
  const { existingRole, requestedRole, mode } = input;
  if (existingRole) {
    if (existingRole !== requestedRole) {
      const existingLabel = roleDisplayLabel(existingRole);
      return {
        ok: false,
        code: 'ROLE_MISMATCH',
        message: `This account is already registered as a ${existingLabel}. Please use the ${existingLabel} portal.`,
      };
    }
    if (mode === 'register' || mode === 'register_check') {
      const existingLabel = roleDisplayLabel(existingRole);
      return {
        ok: false,
        code: 'DUPLICATE_REGISTRATION',
        message: `This account is already registered as a ${existingLabel}. Please switch to Login.`,
      };
    }
    return { ok: true };
  }

  if (mode === 'login') {
    const requestedLabel = roleDisplayLabel(requestedRole);
    return {
      ok: false,
      code: 'ACCOUNT_NOT_FOUND',
      message: `No ${requestedLabel} account found for these credentials. Please switch to Register.`,
    };
  }

  return { ok: true };
}

export interface CleanAddressDraft {
  id?: string;
  roleType: UserRole;
  label: string;
  state: string;
  district: string;
  village: string;
  fullAddress: string;
  lat: number;
  lng: number;
  isDefault: boolean;
}

export function normalizeCleanAddressDraft(
  draft: Partial<CleanAddressDraft> & { roleType: UserRole; lat: number; lng: number },
): CleanAddressDraft {
  const normalizedState = normalizeStateName(draft.state || 'Karnataka');
  const rawDistrict = String(draft.district || '').trim();
  const normalizedDistrict =
    normalizedState === 'Karnataka'
      ? isKarnatakaDistrict(rawDistrict)
        ? rawDistrict
        : normalizeKarnatakaDistrict(rawDistrict) || 'Mandya'
      : rawDistrict || 'Other';

  const village = String(draft.village || '').trim().slice(0, 120);
  const fullAddressRaw = String(draft.fullAddress || '').trim().slice(0, 260);
  const fullAddress =
    fullAddressRaw ||
    [village, normalizedDistrict, normalizedState].filter(Boolean).join(', ').slice(0, 260);
  const label = String(draft.label || 'My Farm').trim().slice(0, 60) || 'My Farm';

  return {
    id: draft.id,
    roleType: draft.roleType,
    label,
    state: normalizedState,
    district: normalizedDistrict,
    village: village || fullAddress.slice(0, 120),
    fullAddress,
    lat: Number.isFinite(draft.lat) ? draft.lat : 12.5218,
    lng: Number.isFinite(draft.lng) ? draft.lng : 76.8951,
    isDefault: Boolean(draft.isDefault),
  };
}

export function formatCleanAddressSummary(addr: Partial<SavedAddress>): string {
  const parts = [
    addr.fullAddress,
    addr.village && (!addr.fullAddress || !addr.fullAddress.toLowerCase().includes(addr.village.toLowerCase()))
      ? addr.village
      : '',
    addr.district && (!addr.fullAddress || !addr.fullAddress.toLowerCase().includes(addr.district.toLowerCase()))
      ? addr.district
      : '',
    addr.state && (!addr.fullAddress || !addr.fullAddress.toLowerCase().includes(addr.state.toLowerCase()))
      ? addr.state
      : '',
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  return parts.join(', ');
}

export interface PlaceSuggestion {
  displayName: string;
  formattedAddress: string;
  village: string;
  district: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  source: 'google' | 'osm' | 'hub';
}

const KARNATAKA_AGRICULTURAL_TOWNS: {
  name: string;
  district: string;
  lat: number;
  lng: number;
}[] = [
  { name: 'Maddur', district: 'Mandya', lat: 12.5842, lng: 77.0439 },
  { name: 'Malavalli', district: 'Mandya', lat: 12.3849, lng: 77.0583 },
  { name: 'Pandavapura', district: 'Mandya', lat: 12.4943, lng: 76.6701 },
  { name: 'Srirangapatna', district: 'Mandya', lat: 12.4212, lng: 76.6931 },
  { name: 'Krishnarajpet', district: 'Mandya', lat: 12.6602, lng: 76.4892 },
  { name: 'Nagamangala', district: 'Mandya', lat: 12.8213, lng: 76.7538 },
  { name: 'Nanjangud', district: 'Mysuru', lat: 12.1194, lng: 76.6808 },
  { name: 'Hunsur', district: 'Mysuru', lat: 12.3067, lng: 76.2867 },
  { name: 'Krishnarajanagara', district: 'Mysuru', lat: 12.4394, lng: 76.3827 },
  { name: 'T. Narasipura', district: 'Mysuru', lat: 12.2121, lng: 76.9041 },
  { name: 'Channarayapatna', district: 'Hassan', lat: 12.9056, lng: 76.3895 },
  { name: 'Arsikere', district: 'Hassan', lat: 13.3144, lng: 76.2571 },
  { name: 'Sakleshpur', district: 'Hassan', lat: 12.9423, lng: 75.7866 },
  { name: 'Belur', district: 'Hassan', lat: 13.1628, lng: 75.8629 },
  { name: 'Tiptur', district: 'Tumakuru', lat: 13.2577, lng: 76.4773 },
  { name: 'Sira', district: 'Tumakuru', lat: 13.7419, lng: 76.9052 },
  { name: 'Kunigal', district: 'Tumakuru', lat: 13.0229, lng: 77.0268 },
  { name: 'Madhugiri', district: 'Tumakuru', lat: 13.6606, lng: 77.2128 },
  { name: 'Channapatna', district: 'Ramanagara', lat: 12.6518, lng: 77.2067 },
  { name: 'Kanakapura', district: 'Ramanagara', lat: 12.5462, lng: 77.4198 },
  { name: 'Doddaballapura', district: 'Bengaluru Rural', lat: 13.2932, lng: 77.5376 },
  { name: 'Devanahalli', district: 'Bengaluru Rural', lat: 13.2478, lng: 77.7126 },
  { name: 'Nelamangala', district: 'Bengaluru Rural', lat: 13.0998, lng: 77.3941 },
  { name: 'Gokak', district: 'Belagavi', lat: 16.1695, lng: 74.8231 },
  { name: 'Athani', district: 'Belagavi', lat: 16.7273, lng: 75.0643 },
  { name: 'Chikodi', district: 'Belagavi', lat: 16.4301, lng: 74.5934 },
  { name: 'Jamkhandi', district: 'Bagalkote', lat: 16.5048, lng: 75.2913 },
  { name: 'Mudhol', district: 'Bagalkote', lat: 16.3284, lng: 75.2858 },
  { name: 'Hospet', district: 'Vijayanagara', lat: 15.2689, lng: 76.3909 },
  { name: 'Gangavathi', district: 'Koppal', lat: 15.4317, lng: 76.5293 },
  { name: 'Sindhanur', district: 'Raichur', lat: 15.7745, lng: 76.7575 },
  { name: 'Manvi', district: 'Raichur', lat: 15.9977, lng: 77.0493 },
  { name: 'Bhadravati', district: 'Shivamogga', lat: 13.8485, lng: 75.7051 },
  { name: 'Sagar', district: 'Shivamogga', lat: 14.1656, lng: 75.0289 },
  { name: 'Shikaripura', district: 'Shivamogga', lat: 14.2704, lng: 75.3578 },
  { name: 'Harihar', district: 'Davanagere', lat: 14.5106, lng: 75.8065 },
  { name: 'Ranebennur', district: 'Haveri', lat: 14.6203, lng: 75.6221 },
  { name: 'Sirsi', district: 'Uttara Kannada', lat: 14.6196, lng: 74.8355 },
  { name: 'Karkala', district: 'Udupi', lat: 13.2156, lng: 74.9964 },
  { name: 'Kundapura', district: 'Udupi', lat: 13.6214, lng: 74.6914 },
  { name: 'Puttur', district: 'Dakshina Kannada', lat: 12.7685, lng: 75.2071 },
  { name: 'Bantwal', district: 'Dakshina Kannada', lat: 12.8919, lng: 75.0341 },
  { name: 'Bangarapet', district: 'Kolar', lat: 12.9912, lng: 78.1794 },
  { name: 'Malur', district: 'Kolar', lat: 13.0033, lng: 77.9412 },
  { name: 'Gauribidanur', district: 'Chikkaballapura', lat: 13.6104, lng: 77.5157 },
  { name: 'Challakere', district: 'Chitradurga', lat: 14.3168, lng: 76.6503 },
  { name: 'Hiriyur', district: 'Chitradurga', lat: 13.9438, lng: 76.6164 },
  { name: 'Sedam', district: 'Kalaburagi', lat: 17.1778, lng: 77.2877 },
  { name: 'Bhalki', district: 'Bidar', lat: 18.0445, lng: 77.2116 },
  { name: 'Indi', district: 'Vijayapura', lat: 17.1731, lng: 75.9598 },
  { name: 'Shorapur', district: 'Yadgir', lat: 16.5218, lng: 76.7574 },
  { name: 'Gundlupet', district: 'Chamarajanagar', lat: 11.8065, lng: 76.6905 },
  { name: 'Kushalnagar', district: 'Kodagu', lat: 12.4581, lng: 75.9571 },
  { name: 'Ron', district: 'Gadag', lat: 15.6997, lng: 75.7364 },
];

export function matchKarnatakaHubLocations(query: string, limit = 6): PlaceSuggestion[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const allPlaces: PlaceSuggestion[] = [
    ...KARNATAKA_AGRICULTURAL_TOWNS.map((t) => ({
      displayName: `${t.name}, ${t.district}, Karnataka`,
      formattedAddress: `${t.name}, ${t.district}, Karnataka`,
      village: t.name,
      district: t.district,
      state: 'Karnataka',
      pincode: '',
      lat: t.lat,
      lng: t.lng,
      source: 'hub' as const,
    })),
    ...KARNATAKA_DISTRICT_HUBS.map((h) => ({
      displayName: `${h.district}, Karnataka`,
      formattedAddress: `${h.district}, Karnataka`,
      village: h.name,
      district: h.district,
      state: 'Karnataka',
      pincode: '',
      lat: h.lat,
      lng: h.lng,
      source: 'hub' as const,
    })),
  ];

  const scored = allPlaces
    .map((place) => {
      const vLower = place.village.toLowerCase();
      const dLower = place.district.toLowerCase();
      const fullLower = place.displayName.toLowerCase();
      let score = 0;
      if (vLower === q || dLower === q) score = 100;
      else if (vLower.startsWith(q)) score = 80;
      else if (dLower.startsWith(q)) score = 70;
      else if (fullLower.includes(q)) score = 50;
      return { place, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.place.village.localeCompare(b.place.village));

  const deduped: PlaceSuggestion[] = [];
  const seen = new Set<string>();
  for (const item of scored) {
    const key = `${item.place.village.toLowerCase()}|${item.place.district.toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(item.place);
      if (deduped.length >= limit) break;
    }
  }
  return deduped;
}

export { KARNATAKA_DISTRICTS };
