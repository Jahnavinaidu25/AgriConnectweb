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

export interface Booking {
  id: string;
  serviceId: string;
  serviceTitle: string;
  categoryName: string;
  equipmentDetails?: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  farmerLat?: number;
  farmerLng?: number;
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
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned || 'item_1';
}

export function clampStr(raw: string, max: number): string {
  return (raw ?? '').trim().slice(0, max);
}

export function formatSavedAddress(addr: Pick<
  SavedAddress,
  'label' | 'surveyOrHouseNo' | 'village' | 'taluk' | 'district' | 'pincode' | 'landmark'
>): string {
  const mainParts = [
    addr.label?.trim(),
    addr.surveyOrHouseNo?.trim(),
    addr.village?.trim(),
    addr.taluk?.trim(),
    [addr.district?.trim(), addr.pincode?.trim()].filter(Boolean).join(' '),
  ].filter(Boolean);
  const base = mainParts.join(', ');
  const lm = addr.landmark?.trim() ? ` (${addr.landmark.trim()})` : '';
  return `${base}${lm}`.slice(0, 200);
}

export function formatShortAddress(addr: Pick<
  SavedAddress,
  'label' | 'village' | 'district' | 'pincode'
>): string {
  const tail = [addr.village?.trim(), addr.district?.trim(), addr.pincode?.trim()]
    .filter(Boolean)
    .join(', ');
  return addr.label?.trim() ? `${addr.label.trim()} · ${tail}` : tail;
}

export function getAllowedRolesForProfile(profile: UserProfile | null): UserRole[] {
  if (!profile) return [];
  if (Array.isArray(profile.allowedRoles) && profile.allowedRoles.length > 0) {
    const clean = profile.allowedRoles.filter(
      (r): r is UserRole => r === 'farmer' || r === 'provider',
    );
    if (clean.length > 0) return Array.from(new Set(clean));
  }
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
