export type UserRole = 'farmer' | 'provider';

export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';

export type PreferredLanguage = 'English' | 'Kannada' | 'Hindi' | 'Telugu';

export type PriceUnit = 'hour' | 'acre' | 'day' | 'trip' | 'quintal' | 'kg' | 'sample' | 'fixed';

export type ListingType = 'tractor' | 'service';

export type TractorCategory =
  | 'Mini Tractor'
  | '35 HP Tractor'
  | '45 HP Tractor'
  | '50 HP Tractor'
  | '60 HP Tractor'
  | 'Other Tractor';

export type BookingStatus = 'pending' | 'accepted' | 'rejected' | 'active' | 'completed' | 'cancelled';

export type PaymentStatus = 'pending' | 'paid_test' | 'refunded';

export type NotificationType =
  | 'booking_request'
  | 'booking_accepted'
  | 'booking_rejected'
  | 'booking_active'
  | 'booking_completed'
  | 'booking_cancelled'
  | 'payment'
  | 'verification';

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface UserProfile {
  uid: string;
  displayName: string;
  photoUrl: string;
  role: UserRole;
  allowedRoles?: UserRole[];
  farmerDisplayName?: string;
  farmerLocation?: string;
  farmerDistrict?: string;
  providerDisplayName?: string;
  providerPhotoUrl?: string;
  providerLocation?: string;
  providerDistrict?: string;
  location: string;
  district: string;
  preferredLanguage: PreferredLanguage;
  businessName: string;
  verificationStatus: VerificationStatus;
  serviceRadiusKm: number;
  licenceNumber: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  providerPhone?: string;
  address: string;
  updatedAt?: unknown;
}

export interface SavedAddress {
  id: string;
  uid: string;
  roleType: UserRole;
  label: string;
  state?: string;
  village: string;
  fullAddress?: string;
  district: string;
  surveyOrHouseNo?: string;
  taluk?: string;
  pincode?: string;
  landmark?: string;
  landAreaNote?: string;
  lat: number;
  lng: number;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconKey: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceListing {
  id: string;
  providerId: string;
  providerName: string;
  providerVerified: boolean;
  listingType?: ListingType;
  categoryId: string;
  categoryName: string;
  subcategory: string;
  title: string;
  brand?: string;
  horsepower?: number;
  tractorCategory?: string;
  description: string;
  price: number;
  priceUnit: PriceUnit;
  pricePerHour?: number;
  pricePerAcre?: number;
  pricePerDay?: number;
  additionalCharges?: string;
  location: string;
  district: string;
  lat: number;
  lng: number;
  coverageRadiusKm?: number;
  equipmentDetails: string;
  licenceInfo: string;
  imageKey: string;
  photoUrls?: string[];
  isAvailable: boolean;
  isDisabled?: boolean;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ServiceBookingType =
  | 'tractor'
  | 'machinery'
  | 'labour'
  | 'harvester'
  | 'spraying'
  | 'irrigation'
  | 'other';

export interface ServiceBookingDetails {
  tractorType?: string;
  machineType?: string;
  workerCount?: number;
  workType?: string;
  cropType?: string;
  landArea?: number;
  sprayingType?: string;
  irrigationType?: string;
  requirements?: string;
  durationText?: string;
}

export interface Booking {
  id: string;
  serviceId: string;
  serviceTitle: string;
  categoryName: string;
  serviceType?: ServiceBookingType;
  serviceDetails?: ServiceBookingDetails;
  equipmentDetails?: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  farmerLat?: number;
  farmerLng?: number;
  locationPermissionGranted?: boolean;
  providerId: string;
  providerName: string;
  providerPhone?: string;
  providerPhotoUrl?: string;
  scheduledDate: string;
  scheduledTime: string;
  serviceLocation: string;
  quantity: number;
  priceUnit: string;
  unitPrice: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paymentRef: string;
  status: BookingStatus;
  rejectionReason?: string;
  notes: string;
  hasReview: boolean;
  responseDeadlineAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  bookingId: string;
  serviceId: string;
  providerId: string;
  farmerId: string;
  farmerName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientId: string;
  senderId: string;
  bookingId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt?: unknown;
}

export interface Report {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: 'service' | 'provider' | 'booking';
  targetId: string;
  reason: string;
  status: ReportStatus;
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LiveTracking {
  bookingId: string;
  farmerId: string;
  providerId: string;
  providerLat: number;
  providerLng: number;
  farmerLat: number;
  farmerLng: number;
  sharingActive: boolean;
  statusNote: string;
  updatedAt?: unknown;
}

// Synchronized verbatim with firebase-blueprint.json constraints
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MAX: 100,
  PHOTO_URL_MAX: 500,
  PHOTO_ARRAY_MAX: 4,
  PHOTO_ITEM_MAX: 180000,
  LOCATION_MAX: 120,
  DISTRICT_MAX: 80,
  BUSINESS_NAME_MAX: 120,
  LICENCE_MAX: 60,
  EMAIL_MAX: 120,
  PHONE_MAX: 24,
  ADDRESS_MAX: 240,
  CATEGORY_NAME_MAX: 80,
  CATEGORY_DESC_MAX: 300,
  SERVICE_TITLE_MAX: 140,
  BRAND_MAX: 80,
  TRACTOR_CAT_MAX: 60,
  ADDITIONAL_CHARGES_MAX: 200,
  SERVICE_DESC_MAX: 1000,
  EQUIPMENT_MAX: 300,
  REJECTION_REASON_MAX: 300,
  NOTES_MAX: 500,
  REVIEW_COMMENT_MAX: 600,
  NOTIFICATION_TITLE_MAX: 120,
  NOTIFICATION_MSG_MAX: 300,
  REPORT_REASON_MAX: 400,
  ADDR_LABEL_MAX: 60,
  ADDR_SURVEY_MAX: 80,
  ADDR_VILLAGE_MAX: 100,
  ADDR_TALUK_MAX: 80,
  ADDR_PINCODE_MAX: 12,
  ADDR_LANDMARK_MAX: 120,
  ADDR_LAND_NOTE_MAX: 120,
  SERVICE_DETAIL_STR_MAX: 80,
  SERVICE_REQUIREMENTS_MAX: 300,
  SERVICE_DURATION_MAX: 60,
} as const;

export function getBookingTypeForService(
  svc: Pick<ServiceListing, 'categoryId' | 'categoryName' | 'title' | 'listingType'>,
): ServiceBookingType {
  const catId = (svc.categoryId || '').toLowerCase();
  const catName = (svc.categoryName || '').toLowerCase();
  const title = (svc.title || '').toLowerCase();

  if (catId === 'tractor' || svc.listingType === 'tractor') return 'tractor';
  if (catId === 'harvester' || catName.includes('harvester') || title.includes('harvester')) {
    return 'harvester';
  }
  if (
    catId === 'manpower' ||
    catName.includes('labour') ||
    catName.includes('manpower') ||
    title.includes('labour') ||
    title.includes('worker')
  ) {
    return 'labour';
  }
  if (
    catId === 'drone' ||
    catId === 'spraying' ||
    catName.includes('drone') ||
    catName.includes('spray') ||
    title.includes('spray') ||
    title.includes('drone')
  ) {
    return 'spraying';
  }
  if (
    catId === 'irrigation' ||
    catName.includes('irrigation') ||
    title.includes('irrigation') ||
    title.includes('drip') ||
    title.includes('sprinkler')
  ) {
    return 'irrigation';
  }
  if (
    catId === 'jcb' ||
    catId === 'machinery' ||
    catId === 'equipment_rental' ||
    catId === 'borewell' ||
    catId === 'land_services' ||
    catName.includes('machin') ||
    catName.includes('jcb') ||
    catName.includes('equipment') ||
    catName.includes('earthmoving') ||
    catName.includes('borewell') ||
    title.includes('jcb') ||
    title.includes('leveller') ||
    title.includes('weeder') ||
    title.includes('drill')
  ) {
    return 'machinery';
  }
  if (title.includes('tractor')) return 'tractor';
  return 'other';
}

export function sanitizeServiceDetails(details?: ServiceBookingDetails): ServiceBookingDetails | undefined {
  if (!details) return undefined;
  const out: ServiceBookingDetails = {};
  if (details.tractorType?.trim()) {
    out.tractorType = details.tractorType.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_DETAIL_STR_MAX);
  }
  if (details.machineType?.trim()) {
    out.machineType = details.machineType.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_DETAIL_STR_MAX);
  }
  if (typeof details.workerCount === 'number' && Number.isFinite(details.workerCount) && details.workerCount >= 1) {
    out.workerCount = Math.min(500, Math.max(1, Math.round(details.workerCount)));
  }
  if (details.workType?.trim()) {
    out.workType = details.workType.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_DETAIL_STR_MAX);
  }
  if (details.cropType?.trim()) {
    out.cropType = details.cropType.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_DETAIL_STR_MAX);
  }
  if (typeof details.landArea === 'number' && Number.isFinite(details.landArea) && details.landArea > 0) {
    out.landArea = Math.min(5000, Math.round(details.landArea * 10) / 10);
  }
  if (details.sprayingType?.trim()) {
    out.sprayingType = details.sprayingType.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_DETAIL_STR_MAX);
  }
  if (details.irrigationType?.trim()) {
    out.irrigationType = details.irrigationType.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_DETAIL_STR_MAX);
  }
  if (details.requirements?.trim()) {
    out.requirements = details.requirements.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_REQUIREMENTS_MAX);
  }
  if (details.durationText?.trim()) {
    out.durationText = details.durationText.trim().slice(0, BLUEPRINT_LIMITS.SERVICE_DURATION_MAX);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function formatBookingDetailsEntries(booking: Pick<Booking, 'serviceDetails'>): { label: string; value: string }[] {
  const d = booking.serviceDetails;
  if (!d) return [];
  const entries: { label: string; value: string }[] = [];
  if (d.tractorType) entries.push({ label: 'Tractor Type', value: d.tractorType });
  if (d.machineType) entries.push({ label: 'Machine Type', value: d.machineType });
  if (d.sprayingType) entries.push({ label: 'Spraying Type', value: d.sprayingType });
  if (d.irrigationType) entries.push({ label: 'Irrigation Type', value: d.irrigationType });
  if (d.workType) entries.push({ label: 'Work Type', value: d.workType });
  if (typeof d.workerCount === 'number' && d.workerCount > 0) {
    entries.push({ label: 'Workers', value: `${d.workerCount}` });
  }
  if (d.cropType) entries.push({ label: 'Crop', value: d.cropType });
  if (typeof d.landArea === 'number' && d.landArea > 0) {
    entries.push({ label: 'Land Area', value: `${d.landArea} Acres` });
  }
  if (d.durationText) entries.push({ label: 'Duration', value: d.durationText });
  if (d.requirements) entries.push({ label: 'Requirements', value: d.requirements });
  return entries;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned || 'item_1';
}

export function clampStr(raw: string, max: number): string {
  return (raw ?? '').trim().slice(0, max);
}

export function formatSavedAddress(addr: Pick<
  SavedAddress,
  'label' | 'state' | 'village' | 'fullAddress' | 'district' | 'surveyOrHouseNo' | 'taluk' | 'pincode' | 'landmark'
>): string {
  const fullText = addr.fullAddress?.trim();
  const mainParts = fullText
    ? [
        addr.label?.trim(),
        addr.village?.trim(),
        fullText,
        addr.district?.trim(),
        addr.state?.trim(),
      ].filter(Boolean)
    : [
        addr.label?.trim(),
        addr.village?.trim(),
        addr.taluk?.trim(),
        [addr.district?.trim(), addr.pincode?.trim()].filter(Boolean).join(' '),
        addr.state?.trim(),
      ].filter(Boolean);

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const part of mainParts) {
    if (!part) continue;
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(part);
    }
  }
  const base = deduped.join(', ');
  const lm = !fullText && addr.landmark?.trim() ? ` (${addr.landmark.trim()})` : '';
  return `${base}${lm}`.slice(0, 240);
}

export function formatShortAddress(addr: Pick<
  SavedAddress,
  'label' | 'village' | 'district' | 'state' | 'pincode'
>): string {
  const tail = [addr.village?.trim(), addr.district?.trim(), addr.state?.trim()]
    .filter(Boolean)
    .join(', ');
  return addr.label?.trim() ? `${addr.label.trim()} · ${tail}` : tail;
}

export function getAllowedRolesForProfile(profile: UserProfile | null): UserRole[] {
  if (!profile) return [];
  return [profile.role];
}

export function getFarmerNameForProfile(profile: UserProfile | null, fallback = 'Farmer'): string {
  if (!profile) return fallback;
  return (profile.farmerDisplayName || profile.displayName || fallback).trim();
}

export function getProviderNameForProfile(profile: UserProfile | null, fallback = 'Service Provider'): string {
  if (!profile) return fallback;
  return (profile.providerDisplayName || profile.businessName || fallback).trim();
}
