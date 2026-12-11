export type UserRole = 'farmer' | 'provider';

export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';

export type PreferredLanguage = 'English' | 'Kannada' | 'Hindi' | 'Telugu';

export type PriceUnit = 'hour' | 'acre' | 'day' | 'trip' | 'quintal' | 'kg' | 'sample' | 'fixed';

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
  address: string;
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
  categoryId: string;
  categoryName: string;
  subcategory: string;
  title: string;
  description: string;
  price: number;
  priceUnit: PriceUnit;
  location: string;
  district: string;
  lat: number;
  lng: number;
  equipmentDetails: string;
  licenceInfo: string;
  imageKey: string;
  isAvailable: boolean;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Booking {
  id: string;
  serviceId: string;
  serviceTitle: string;
  categoryName: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  providerId: string;
  providerName: string;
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
  SERVICE_DESC_MAX: 1000,
  EQUIPMENT_MAX: 300,
  NOTES_MAX: 500,
  REVIEW_COMMENT_MAX: 600,
  NOTIFICATION_TITLE_MAX: 120,
  NOTIFICATION_MSG_MAX: 300,
  REPORT_REASON_MAX: 400,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.ID_MAX);
  return cleaned || 'item_1';
}

export function clampStr(raw: string, max: number): string {
  return (raw ?? '').trim().slice(0, max);
}
