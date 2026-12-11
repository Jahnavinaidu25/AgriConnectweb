import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_CATEGORIES, LOCATION_HUBS, SAMPLE_MARKETPLACE_SERVICES } from '../data/catalog';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AppNotification,
  BLUEPRINT_LIMITS,
  Booking,
  BookingStatus,
  LiveTracking,
  NotificationType,
  PaymentStatus,
  PreferredLanguage,
  Report,
  ReportStatus,
  Review,
  ServiceCategory,
  ServiceListing,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VerificationStatus,
  clampStr,
  sanitizeId,
} from '../types/marketplace';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export async function checkIsAdmin(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (emailVerified && email === BOOTSTRAP_ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchUserProfile(uid: string): Promise<{
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
}> {
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    const privateSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    return {
      profile: profileSnap.exists() ? (profileSnap.data() as UserProfile) : null,
      privateInfo: privateSnap.exists() ? (privateSnap.data() as UserPrivateInfo) : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function saveUserProfile(params: {
  uid: string;
  existingProfile: UserProfile | null;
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
  email: string;
  phone: string;
  address: string;
}): Promise<void> {
  const userPath = `users/${params.uid}`;
  const privatePath = `users/${params.uid}/private/info`;
  try {
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', params.uid);
    const privateRef = doc(db, 'users', params.uid, 'private', 'info');

    const safeStatus: VerificationStatus =
      params.existingProfile?.verificationStatus === 'verified'
        ? 'verified'
        : params.verificationStatus === 'pending'
          ? 'pending'
          : params.existingProfile?.verificationStatus === 'rejected' && params.verificationStatus === 'rejected'
            ? 'rejected'
            : 'none';

    const profilePayload = {
      uid: params.uid,
      displayName: clampStr(params.displayName || 'AgriConnect User', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      photoUrl: clampStr(params.photoUrl, BLUEPRINT_LIMITS.PHOTO_URL_MAX),
      role: params.role,
      location: clampStr(params.location || 'Mandya Central', BLUEPRINT_LIMITS.LOCATION_MAX),
      district: clampStr(params.district || 'Mandya', BLUEPRINT_LIMITS.DISTRICT_MAX),
      preferredLanguage: params.preferredLanguage,
      businessName: clampStr(params.businessName, BLUEPRINT_LIMITS.BUSINESS_NAME_MAX),
      verificationStatus: safeStatus,
      serviceRadiusKm: Math.max(0, Math.min(500, Number(params.serviceRadiusKm) || 25)),
      licenceNumber: clampStr(params.licenceNumber, BLUEPRINT_LIMITS.LICENCE_MAX),
      createdAt: params.existingProfile ? params.existingProfile.createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (!params.existingProfile) {
      batch.set(userRef, profilePayload);
    } else {
      batch.update(userRef, {
        displayName: profilePayload.displayName,
        photoUrl: profilePayload.photoUrl,
        role: profilePayload.role,
        location: profilePayload.location,
        district: profilePayload.district,
        preferredLanguage: profilePayload.preferredLanguage,
        businessName: profilePayload.businessName,
        verificationStatus: profilePayload.verificationStatus,
        serviceRadiusKm: profilePayload.serviceRadiusKm,
        licenceNumber: profilePayload.licenceNumber,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(privateRef, {
      uid: params.uid,
      email: clampStr(params.email, BLUEPRINT_LIMITS.EMAIL_MAX),
      phone: clampStr(params.phone, BLUEPRINT_LIMITS.PHONE_MAX),
      address: clampStr(params.address, BLUEPRINT_LIMITS.ADDRESS_MAX),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} & ${privatePath}`);
  }
}

export async function fetchCategories(includeInactive = false): Promise<ServiceCategory[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(50))
      : query(collection(db, 'categories'), where('isActive', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as ServiceCategory);
    return list.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function fetchActiveServices(): Promise<ServiceListing[]> {
  try {
    const q = query(collection(db, 'services'), where('isActive', '==', true), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceListing);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export async function fetchAllServicesAdmin(): Promise<ServiceListing[]> {
  try {
    const q = query(collection(db, 'services'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceListing);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export async function fetchProviderServices(providerId: string): Promise<ServiceListing[]> {
  try {
    const q = query(collection(db, 'services'), where('providerId', '==', providerId), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceListing);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export async function createOrUpdateService(params: {
  existing?: ServiceListing | null;
  providerId: string;
  providerName: string;
  providerVerified: boolean;
  categoryId: string;
  categoryName: string;
  subcategory: string;
  title: string;
  description: string;
  price: number;
  priceUnit: ServiceListing['priceUnit'];
  location: string;
  district: string;
  lat: number;
  lng: number;
  equipmentDetails: string;
  licenceInfo: string;
  imageKey: string;
  isAvailable: boolean;
}): Promise<string> {
  const id = params.existing ? params.existing.id : makeId('svc');
  try {
    const ref = doc(db, 'services', id);
    if (!params.existing) {
      await setDoc(ref, {
        id,
        providerId: params.providerId,
        providerName: clampStr(params.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        providerVerified: params.providerVerified,
        categoryId: sanitizeId(params.categoryId),
        categoryName: clampStr(params.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        subcategory: clampStr(params.subcategory, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        title: clampStr(params.title, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
        description: clampStr(params.description, BLUEPRINT_LIMITS.SERVICE_DESC_MAX),
        price: Math.max(0, Number(params.price) || 0),
        priceUnit: params.priceUnit,
        location: clampStr(params.location, BLUEPRINT_LIMITS.LOCATION_MAX),
        district: clampStr(params.district, BLUEPRINT_LIMITS.DISTRICT_MAX),
        lat: Number(params.lat) || 12.5218,
        lng: Number(params.lng) || 76.8951,
        equipmentDetails: clampStr(params.equipmentDetails, BLUEPRINT_LIMITS.EQUIPMENT_MAX),
        licenceInfo: clampStr(params.licenceInfo, BLUEPRINT_LIMITS.LICENCE_MAX),
        imageKey: clampStr(params.imageKey, 200),
        isAvailable: params.isAvailable,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        providerName: clampStr(params.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        categoryId: sanitizeId(params.categoryId),
        categoryName: clampStr(params.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        subcategory: clampStr(params.subcategory, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        title: clampStr(params.title, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
        description: clampStr(params.description, BLUEPRINT_LIMITS.SERVICE_DESC_MAX),
        price: Math.max(0, Number(params.price) || 0),
        priceUnit: params.priceUnit,
        location: clampStr(params.location, BLUEPRINT_LIMITS.LOCATION_MAX),
        district: clampStr(params.district, BLUEPRINT_LIMITS.DISTRICT_MAX),
        lat: Number(params.lat) || 12.5218,
        lng: Number(params.lng) || 76.8951,
        equipmentDetails: clampStr(params.equipmentDetails, BLUEPRINT_LIMITS.EQUIPMENT_MAX),
        licenceInfo: clampStr(params.licenceInfo, BLUEPRINT_LIMITS.LICENCE_MAX),
        imageKey: clampStr(params.imageKey, 200),
        isAvailable: params.isAvailable,
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `services/${id}`);
  }
}

export async function toggleServiceAvailability(serviceId: string, isAvailable: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'services', serviceId), {
      isAvailable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `services/${serviceId}`);
  }
}

export async function removeService(serviceId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'services', serviceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `services/${serviceId}`);
  }
}

function timestampMillis(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function sortBookingsNewest(items: Booking[]): Booking[] {
  return [...items].sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
}

export async function fetchFarmerBookings(farmerId: string): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), where('farmerId', '==', farmerId), limit(60));
    const snap = await getDocs(q);
    return sortBookingsNewest(snap.docs.map((d) => d.data() as Booking));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchProviderBookings(providerId: string): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), where('providerId', '==', providerId), limit(60));
    const snap = await getDocs(q);
    return sortBookingsNewest(snap.docs.map((d) => d.data() as Booking));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchAllBookingsAdmin(): Promise<Booking[]> {
  try {
    const q = query(collection(db, 'bookings'), limit(100));
    const snap = await getDocs(q);
    return sortBookingsNewest(snap.docs.map((d) => d.data() as Booking));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function createBookingWithNotification(params: {
  service: ServiceListing;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  scheduledDate: string;
  scheduledTime: string;
  serviceLocation: string;
  quantity: number;
  notes: string;
  payNowTestMode: boolean;
}): Promise<string> {
  const bookingId = makeId('bkg');
  const notifId = makeId('ntf');
  try {
    const batch = writeBatch(db);
    const quantity = Math.max(1, Math.min(10000, Number(params.quantity) || 1));
    const totalAmount = Math.round(params.service.price * quantity);
    const paymentStatus: PaymentStatus = params.payNowTestMode ? 'paid_test' : 'pending';
    const paymentRef = params.payNowTestMode ? `TEST-PAY-${Date.now().toString().slice(-6)}` : 'PAY-ON-SERVICE';
    const deadline = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

    batch.set(doc(db, 'bookings', bookingId), {
      id: bookingId,
      serviceId: params.service.id,
      serviceTitle: clampStr(params.service.title, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
      categoryName: clampStr(params.service.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
      farmerId: params.farmerId,
      farmerName: clampStr(params.farmerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      farmerPhone: clampStr(params.farmerPhone || 'Not provided', BLUEPRINT_LIMITS.PHONE_MAX),
      providerId: params.service.providerId,
      providerName: clampStr(params.service.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      scheduledDate: clampStr(params.scheduledDate, 20),
      scheduledTime: clampStr(params.scheduledTime, 30),
      serviceLocation: clampStr(params.serviceLocation, 200),
      quantity,
      priceUnit: clampStr(params.service.priceUnit, 20),
      unitPrice: params.service.price,
      totalAmount,
      paymentStatus,
      paymentRef,
      status: 'pending',
      notes: clampStr(params.notes, BLUEPRINT_LIMITS.NOTES_MAX),
      hasReview: false,
      responseDeadlineAt: deadline,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientId: params.service.providerId,
      senderId: params.farmerId,
      bookingId,
      title: 'New Booking Request',
      message: clampStr(
        `${params.farmerName} requested ${params.service.title} for ${params.scheduledDate} (${quantity} ${params.service.priceUnit}).`,
        BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX,
      ),
      type: 'booking_request' as NotificationType,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return bookingId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `bookings/${bookingId}`);
  }
}

export async function updateBookingStatusWithNotification(params: {
  booking: Booking;
  actorUid: string;
  actorRole: 'farmer' | 'provider' | 'admin';
  nextStatus: BookingStatus;
}): Promise<void> {
  const { booking, actorUid, actorRole, nextStatus } = params;
  const notifId = makeId('ntf');
  try {
    const batch = writeBatch(db);
    const bookingRef = doc(db, 'bookings', booking.id);

    let nextPaymentStatus: PaymentStatus = booking.paymentStatus;
    if ((nextStatus === 'cancelled' || nextStatus === 'rejected') && booking.paymentStatus === 'paid_test') {
      nextPaymentStatus = 'refunded';
    }

    if ((actorRole === 'provider' || actorRole === 'farmer') && (nextStatus === 'active' || nextStatus === 'completed')) {
      batch.update(bookingRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(bookingRef, {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        updatedAt: serverTimestamp(),
      });
    }

    const recipientId = actorUid === booking.farmerId ? booking.providerId : booking.farmerId;
    const notifTypeMap: Record<BookingStatus, NotificationType> = {
      pending: 'booking_request',
      accepted: 'booking_accepted',
      rejected: 'booking_rejected',
      active: 'booking_active',
      completed: 'booking_completed',
      cancelled: 'booking_cancelled',
    };

    const statusText: Record<BookingStatus, string> = {
      pending: 'Booking pending',
      accepted: `Booking Accepted — ${booking.serviceTitle}`,
      rejected: `Booking Declined — ${booking.serviceTitle}`,
      active: `Service Started — ${booking.serviceTitle}`,
      completed: `Service Completed — ${booking.serviceTitle}`,
      cancelled: `Booking Cancelled — ${booking.serviceTitle}`,
    };

    const msgText =
      nextPaymentStatus === 'refunded'
        ? `${statusText[nextStatus]}. Test payment refund initiated (${booking.paymentRef}).`
        : `${statusText[nextStatus]} scheduled for ${booking.scheduledDate}.`;

    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientId,
      senderId: actorUid,
      bookingId: booking.id,
      title: clampStr(statusText[nextStatus], BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX),
      message: clampStr(msgText, BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX),
      type: notifTypeMap[nextStatus],
      isRead: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
  }
}

export async function fetchReviews(): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), where('rating', '>=', 1), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Review);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function submitReviewAtomic(params: {
  booking: Booking;
  farmerName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const { booking, farmerName, rating, comment } = params;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'reviews', booking.id), {
      id: booking.id,
      bookingId: booking.id,
      serviceId: booking.serviceId,
      providerId: booking.providerId,
      farmerId: booking.farmerId,
      farmerName: clampStr(farmerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      rating: Math.max(1, Math.min(5, Math.round(rating))),
      comment: clampStr(comment, BLUEPRINT_LIMITS.REVIEW_COMMENT_MAX),
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'bookings', booking.id), {
      hasReview: true,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${booking.id}`);
  }
}

export async function fetchNotifications(uid: string): Promise<AppNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AppNotification);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function submitReport(params: {
  reporterId: string;
  reporterName: string;
  targetType: 'service' | 'provider' | 'booking';
  targetId: string;
  reason: string;
}): Promise<void> {
  const id = makeId('rpt');
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      reporterId: params.reporterId,
      reporterName: clampStr(params.reporterName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      targetType: params.targetType,
      targetId: sanitizeId(params.targetId),
      reason: clampStr(params.reason, BLUEPRINT_LIMITS.REPORT_REASON_MAX),
      status: 'open',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

// Admin Operations
export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAllReportsAdmin(): Promise<Report[]> {
  try {
    const q = query(collection(db, 'reports'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Report);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function adminUpdateProviderVerification(params: {
  adminUid: string;
  user: UserProfile;
  nextStatus: VerificationStatus;
}): Promise<void> {
  const { adminUid, user, nextStatus } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.uid), {
      verificationStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const svcSnap = await getDocs(
      query(collection(db, 'services'), where('providerId', '==', user.uid), limit(50)),
    );
    const verifiedFlag = nextStatus === 'verified';
    svcSnap.docs.forEach((svcDoc) => {
      batch.update(svcDoc.ref, {
        providerVerified: verifiedFlag,
        updatedAt: serverTimestamp(),
      });
    });

    const notifId = makeId('ntf');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientId: user.uid,
      senderId: adminUid,
      bookingId: '',
      title: `Provider Verification: ${nextStatus.toUpperCase()}`,
      message:
        nextStatus === 'verified'
          ? 'Your provider profile and listings are now verified on AgriConnect.'
          : 'Your provider verification status was updated by an administrator.',
      type: 'verification',
      isRead: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function adminToggleServiceActive(serviceId: string, isActive: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'services', serviceId), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `services/${serviceId}`);
  }
}

export async function adminSaveCategory(category: {
  id?: string;
  name: string;
  slug: string;
  description: string;
  iconKey: string;
  isActive: boolean;
  sortOrder: number;
  isNew: boolean;
}): Promise<void> {
  const id = sanitizeId(category.id || category.slug || category.name.toLowerCase());
  try {
    if (category.isNew) {
      await setDoc(doc(db, 'categories', id), {
        id,
        name: clampStr(category.name, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        slug: clampStr(category.slug, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        description: clampStr(category.description, BLUEPRINT_LIMITS.CATEGORY_DESC_MAX),
        iconKey: clampStr(category.iconKey || 'tractor', 40),
        isActive: category.isActive,
        sortOrder: Math.max(0, Math.min(1000, Math.round(category.sortOrder))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'categories', id), {
        name: clampStr(category.name, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        slug: clampStr(category.slug, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        description: clampStr(category.description, BLUEPRINT_LIMITS.CATEGORY_DESC_MAX),
        iconKey: clampStr(category.iconKey || 'tractor', 40),
        isActive: category.isActive,
        sortOrder: Math.max(0, Math.min(1000, Math.round(category.sortOrder))),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${id}`);
  }
}

export async function adminResolveReport(reportId: string, status: ReportStatus, adminNote: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNote: clampStr(adminNote, BLUEPRINT_LIMITS.REPORT_REASON_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

// Ensures a preview fallback listing becomes a live Firestore service owned by the user for seamless booking & testing
export async function ensureLiveServiceForBooking(
  fallbackSvc: ServiceListing,
  uid: string,
  providerVerified: boolean,
  existingServices: ServiceListing[] = [],
): Promise<ServiceListing> {
  const liveId = sanitizeId(`${fallbackSvc.id}_${uid.slice(0, 8)}`);
  const existing = existingServices.find((s) => s.id === liveId);
  if (existing) {
    return existing;
  }

  const cleanPayload: ServiceListing = {
    id: liveId,
    providerId: uid,
    providerName: clampStr(fallbackSvc.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
    providerVerified,
    categoryId: sanitizeId(fallbackSvc.categoryId),
    categoryName: clampStr(fallbackSvc.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
    subcategory: clampStr(fallbackSvc.subcategory, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
    title: clampStr(fallbackSvc.title, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
    description: clampStr(fallbackSvc.description, BLUEPRINT_LIMITS.SERVICE_DESC_MAX),
    price: Math.max(0, Number(fallbackSvc.price) || 0),
    priceUnit: fallbackSvc.priceUnit,
    location: clampStr(fallbackSvc.location, BLUEPRINT_LIMITS.LOCATION_MAX),
    district: clampStr(fallbackSvc.district, BLUEPRINT_LIMITS.DISTRICT_MAX),
    lat: Number(fallbackSvc.lat) || 12.5218,
    lng: Number(fallbackSvc.lng) || 76.8951,
    equipmentDetails: clampStr(fallbackSvc.equipmentDetails, BLUEPRINT_LIMITS.EQUIPMENT_MAX),
    licenceInfo: clampStr(fallbackSvc.licenceInfo, BLUEPRINT_LIMITS.LICENCE_MAX),
    imageKey: clampStr(fallbackSvc.imageKey, 200),
    isAvailable: Boolean(fallbackSvc.isAvailable),
    isActive: true,
  };

  try {
    await setDoc(doc(db, 'services', liveId), {
      ...cleanPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return cleanPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `services/${liveId}`);
  }
}

// Explicit Admin-triggered starter catalog seed (splits writes into compact batches and safely updates existing docs)
export async function adminSeedCatalog(adminUid?: string): Promise<void> {
  try {
    const [existingCatSnap, existingSvcSnap] = await Promise.all([
      getDocs(query(collection(db, 'categories'), limit(50))),
      getDocs(query(collection(db, 'services'), limit(100))),
    ]);

    const existingCatIds = new Set(existingCatSnap.docs.map((d) => d.id));
    const existingSvcs = new Map(existingSvcSnap.docs.map((d) => [d.id, d.data() as ServiceListing]));

    const catBatch1 = writeBatch(db);
    DEFAULT_CATEGORIES.slice(0, 7).forEach((cat) => {
      const ref = doc(db, 'categories', cat.id);
      if (existingCatIds.has(cat.id)) {
        catBatch1.update(ref, {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          iconKey: cat.iconKey,
          isActive: cat.isActive,
          sortOrder: cat.sortOrder,
          updatedAt: serverTimestamp(),
        });
      } else {
        catBatch1.set(ref, {
          ...cat,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
    await catBatch1.commit();

    const catBatch2 = writeBatch(db);
    DEFAULT_CATEGORIES.slice(7).forEach((cat) => {
      const ref = doc(db, 'categories', cat.id);
      if (existingCatIds.has(cat.id)) {
        catBatch2.update(ref, {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          iconKey: cat.iconKey,
          isActive: cat.isActive,
          sortOrder: cat.sortOrder,
          updatedAt: serverTimestamp(),
        });
      } else {
        catBatch2.set(ref, {
          ...cat,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
    await catBatch2.commit();

    const svcBatch = writeBatch(db);
    SAMPLE_MARKETPLACE_SERVICES.forEach((svc) => {
      const ref = doc(db, 'services', svc.id);
      const existing = existingSvcs.get(svc.id);
      if (!existing) {
        svcBatch.set(ref, {
          ...svc,
          providerId: adminUid || svc.providerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (adminUid && existing.providerId === adminUid) {
        svcBatch.update(ref, {
          title: svc.title,
          description: svc.description,
          price: svc.price,
          priceUnit: svc.priceUnit,
          imageKey: svc.imageKey,
          isActive: true,
          isAvailable: svc.isAvailable,
          updatedAt: serverTimestamp(),
        });
      } else {
        svcBatch.update(ref, {
          providerVerified: svc.providerVerified,
          isActive: true,
          isAvailable: svc.isAvailable,
          updatedAt: serverTimestamp(),
        });
      }
    });
    await svcBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories & services');
  }
}

export function getHubCoordsForLocation(locationText?: string): { lat: number; lng: number } {
  if (locationText) {
    const lower = locationText.toLowerCase();
    const matched = LOCATION_HUBS.find(
      (h) => lower.includes(h.district.toLowerCase()) || lower.includes(h.name.toLowerCase()),
    );
    if (matched) {
      return { lat: matched.lat, lng: matched.lng };
    }
  }
  return { lat: LOCATION_HUBS[0].lat, lng: LOCATION_HUBS[0].lng };
}

const LOCAL_TRACKING_EVENT = 'agriconnect-local-tracking';

function readLocalTracking(bookingId: string): LiveTracking | null {
  try {
    const raw = window.localStorage.getItem(`agriconnect_local_tracking_${bookingId}`);
    return raw ? (JSON.parse(raw) as LiveTracking) : null;
  } catch {
    return null;
  }
}

function writeLocalTracking(data: LiveTracking): void {
  try {
    window.localStorage.setItem(`agriconnect_local_tracking_${data.bookingId}`, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(LOCAL_TRACKING_EVENT, { detail: data.bookingId }));
  } catch {
    // ignore storage errors
  }
}

export function subscribeToBookingTracking(
  bookingId: string,
  onUpdate: (tracking: LiveTracking | null) => void,
): () => void {
  if (!auth.currentUser) {
    onUpdate(readLocalTracking(bookingId));
    const onLocalUpdate = (ev: Event) => {
      const customEv = ev as CustomEvent<string>;
      if (customEv.detail === bookingId) {
        onUpdate(readLocalTracking(bookingId));
      }
    };
    window.addEventListener(LOCAL_TRACKING_EVENT, onLocalUpdate);
    return () => window.removeEventListener(LOCAL_TRACKING_EVENT, onLocalUpdate);
  }

  const ref = doc(db, 'tracking', bookingId);
  return onSnapshot(
    ref,
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as LiveTracking) : null);
    },
    (error) => {
      console.warn('Live tracking subscription notice:', error);
      onUpdate(null);
    },
  );
}

export async function upsertProviderTracking(params: {
  booking: Booking;
  providerLat: number;
  providerLng: number;
  farmerLat: number;
  farmerLng: number;
  sharingActive: boolean;
  statusNote: string;
}): Promise<void> {
  const { booking, providerLat, providerLng, farmerLat, farmerLng, sharingActive, statusNote } = params;
  const safeNote = clampStr(statusNote, 120);

  if (!auth.currentUser) {
    const existing = readLocalTracking(booking.id);
    writeLocalTracking({
      bookingId: booking.id,
      farmerId: booking.farmerId,
      providerId: booking.providerId,
      providerLat: Number(providerLat),
      providerLng: Number(providerLng),
      farmerLat: existing?.farmerLat ?? Number(farmerLat),
      farmerLng: existing?.farmerLng ?? Number(farmerLng),
      sharingActive,
      statusNote: safeNote,
      updatedAt: new Date().toISOString(),
    });
    return;
  }

  const ref = doc(db, 'tracking', booking.id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        bookingId: booking.id,
        farmerId: booking.farmerId,
        providerId: booking.providerId,
        providerLat: Number(providerLat),
        providerLng: Number(providerLng),
        farmerLat: Number(farmerLat),
        farmerLng: Number(farmerLng),
        sharingActive,
        statusNote: safeNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        providerLat: Number(providerLat),
        providerLng: Number(providerLng),
        sharingActive,
        statusNote: safeNote,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tracking/${booking.id}`);
  }
}

export async function updateFarmerTrackingLocation(params: {
  booking: Booking;
  farmerLat: number;
  farmerLng: number;
  fallbackProviderLat: number;
  fallbackProviderLng: number;
}): Promise<void> {
  const { booking, farmerLat, farmerLng, fallbackProviderLat, fallbackProviderLng } = params;

  if (!auth.currentUser) {
    const existing = readLocalTracking(booking.id);
    writeLocalTracking({
      bookingId: booking.id,
      farmerId: booking.farmerId,
      providerId: booking.providerId,
      providerLat: existing?.providerLat ?? Number(fallbackProviderLat),
      providerLng: existing?.providerLng ?? Number(fallbackProviderLng),
      farmerLat: Number(farmerLat),
      farmerLng: Number(farmerLng),
      sharingActive: existing?.sharingActive ?? false,
      statusNote: existing?.statusNote ?? 'Waiting for provider to share live location',
      updatedAt: new Date().toISOString(),
    });
    return;
  }

  const ref = doc(db, 'tracking', booking.id);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        bookingId: booking.id,
        farmerId: booking.farmerId,
        providerId: booking.providerId,
        providerLat: Number(fallbackProviderLat),
        providerLng: Number(fallbackProviderLng),
        farmerLat: Number(farmerLat),
        farmerLng: Number(farmerLng),
        sharingActive: false,
        statusNote: 'Waiting for provider to share live location',
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        farmerLat: Number(farmerLat),
        farmerLng: Number(farmerLng),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tracking/${booking.id}`);
  }
}

export async function clearAllUserBookings(params: {
  bookings: Booking[];
  notifications: AppNotification[];
}): Promise<void> {
  const uniqueBookings = Array.from(
    new Map(params.bookings.map((b) => [b.id, b])).values(),
  );
  const uniqueNotificationIds = Array.from(
    new Set(params.notifications.map((n) => n.id)),
  );

  // Clear local tracking entries for these bookings
  try {
    uniqueBookings.forEach((b) => {
      window.localStorage.removeItem(`agriconnect_local_tracking_${b.id}`);
    });
  } catch {
    // ignore storage errors
  }

  if (!auth.currentUser) return;

  // Delete existing tracking and review docs safely before deleting parent bookings
  await Promise.allSettled(
    uniqueBookings.map(async (b) => {
      const trackRef = doc(db, 'tracking', b.id);
      const trackSnap = await getDoc(trackRef);
      if (trackSnap.exists()) {
        await deleteDoc(trackRef);
      }
      if (b.hasReview) {
        const revRef = doc(db, 'reviews', b.id);
        const revSnap = await getDoc(revRef);
        if (revSnap.exists()) {
          await deleteDoc(revRef);
        }
      }
    }),
  );

  // Delete bookings and notifications in chunked batches
  const deleteRefs = [
    ...uniqueBookings.map((b) => doc(db, 'bookings', b.id)),
    ...uniqueNotificationIds.map((id) => doc(db, 'notifications', id)),
  ];

  for (let i = 0; i < deleteRefs.length; i += 400) {
    const chunk = deleteRefs.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}


