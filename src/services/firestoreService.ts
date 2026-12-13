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
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_CATEGORIES, LOCATION_HUBS, SAMPLE_MARKETPLACE_SERVICES } from '../data/catalog';
import { buildDemoFarmerDataset, buildDemoProviderDataset } from '../data/demoData';
import { auth, BOOTSTRAP_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AppNotification,
  BLUEPRINT_LIMITS,
  Booking,
  BookingStatus,
  ListingType,
  LiveTracking,
  NotificationType,
  PaymentStatus,
  PreferredLanguage,
  PriceUnit,
  Report,
  ReportStatus,
  Review,
  SavedAddress,
  ServiceBookingDetails,
  ServiceBookingType,
  ServiceCategory,
  ServiceListing,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VerificationStatus,
  clampStr,
  getBookingTypeForService,
  sanitizeId,
  sanitizeServiceDetails,
} from '../types/marketplace';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export async function compressImageToDataUrl(file: File, maxDim = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        let targetMax = maxDim;
        for (const attemptQuality of [quality, 0.55, 0.4, 0.28]) {
          const scale = Math.min(1, targetMax / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Unable to process image.'));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', attemptQuality);
          if (dataUrl.length <= BLUEPRINT_LIMITS.PHOTO_ITEM_MAX) {
            resolve(dataUrl);
            return;
          }
          targetMax = Math.max(240, Math.round(targetMax * 0.72));
        }
        reject(new Error('Image is too large even after compression. Please choose a smaller photo.'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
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

export async function fetchUserAddresses(uid: string): Promise<SavedAddress[]> {
  try {
    const q = query(
      collection(db, 'users', uid, 'addresses'),
      where('uid', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as SavedAddress);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/addresses`);
  }
}

export async function saveUserAddress(params: {
  uid: string;
  existing?: SavedAddress | null;
  existingAddresses: SavedAddress[];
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
}): Promise<string> {
  const id = params.existing ? params.existing.id : makeId('addr');
  const addrPath = `users/${params.uid}/addresses/${id}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', params.uid, 'addresses', id);

    if (params.isDefault) {
      params.existingAddresses
        .filter((a) => a.id !== id && a.roleType === params.roleType && a.isDefault)
        .forEach((other) => {
          batch.update(doc(db, 'users', params.uid, 'addresses', other.id), {
            isDefault: false,
            updatedAt: serverTimestamp(),
          });
        });
    }

    const cleanDistrict = clampStr(params.district, BLUEPRINT_LIMITS.DISTRICT_MAX);
    const safeDistrict = cleanDistrict.length >= 2 ? cleanDistrict : 'Mandya';
    const cleanVillage = clampStr(params.village, BLUEPRINT_LIMITS.ADDR_VILLAGE_MAX);
    const safeVillage = cleanVillage.length >= 2 ? cleanVillage : safeDistrict;
    const cleanLabel = clampStr(params.label, BLUEPRINT_LIMITS.ADDR_LABEL_MAX) || 'Farm Address';
    const rawLat = Number(params.lat);
    const rawLng = Number(params.lng);
    const safeLat = Number.isFinite(rawLat) ? Math.max(-90, Math.min(90, rawLat)) : 12.5218;
    const safeLng = Number.isFinite(rawLng) ? Math.max(-180, Math.min(180, rawLng)) : 76.8951;

    const baseFields = {
      roleType: params.roleType,
      label: cleanLabel,
      surveyOrHouseNo: clampStr(params.surveyOrHouseNo, BLUEPRINT_LIMITS.ADDR_SURVEY_MAX),
      village: safeVillage,
      taluk: clampStr(params.taluk, BLUEPRINT_LIMITS.ADDR_TALUK_MAX),
      district: safeDistrict,
      pincode: clampStr(params.pincode, BLUEPRINT_LIMITS.ADDR_PINCODE_MAX),
      landmark: clampStr(params.landmark, BLUEPRINT_LIMITS.ADDR_LANDMARK_MAX),
      landAreaNote: clampStr(params.landAreaNote, BLUEPRINT_LIMITS.ADDR_LAND_NOTE_MAX),
      lat: safeLat,
      lng: safeLng,
      isDefault: Boolean(params.isDefault),
      updatedAt: serverTimestamp(),
    };

    if (!params.existing) {
      batch.set(ref, {
        id,
        uid: params.uid,
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(ref, baseFields);
    }

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, addrPath);
  }
}

export async function setDefaultUserAddress(params: {
  uid: string;
  addressId: string;
  roleType: UserRole;
  existingAddresses: SavedAddress[];
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    params.existingAddresses
      .filter((a) => a.roleType === params.roleType)
      .forEach((a) => {
        const shouldBeDefault = a.id === params.addressId;
        if (a.isDefault !== shouldBeDefault) {
          batch.update(doc(db, 'users', params.uid, 'addresses', a.id), {
            isDefault: shouldBeDefault,
            updatedAt: serverTimestamp(),
          });
        }
      });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.uid}/addresses/${params.addressId}`);
  }
}

export async function deleteUserAddress(uid: string, addressId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/addresses/${addressId}`);
  }
}

export async function saveUserProfile(params: {
  uid: string;
  existingProfile: UserProfile | null;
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
  email: string;
  phone: string;
  providerPhone?: string;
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

    const existingAllowed =
      params.existingProfile?.allowedRoles && params.existingProfile.allowedRoles.length > 0
        ? params.existingProfile.allowedRoles
        : params.existingProfile
          ? [params.existingProfile.role]
          : undefined;

    const resolvedAllowedRoles: UserRole[] = existingAllowed
      ? existingAllowed
      : params.allowedRoles && params.allowedRoles.length > 0
        ? Array.from(new Set(params.allowedRoles))
        : [params.role];

    const safeRole: UserRole = resolvedAllowedRoles.includes(params.role)
      ? params.role
      : resolvedAllowedRoles[0];

    const resolvedFarmerName = clampStr(
      params.farmerDisplayName ??
        params.existingProfile?.farmerDisplayName ??
        (safeRole === 'farmer' ? params.displayName : params.existingProfile?.displayName || params.displayName || 'Farmer'),
      BLUEPRINT_LIMITS.DISPLAY_NAME_MAX,
    );

    const resolvedProviderName = clampStr(
      params.providerDisplayName ??
        params.existingProfile?.providerDisplayName ??
        (params.businessName || (safeRole === 'provider' ? params.displayName : '')),
      BLUEPRINT_LIMITS.DISPLAY_NAME_MAX,
    );

    const profilePayload = {
      uid: params.uid,
      displayName: clampStr(
        params.displayName.trim() || resolvedFarmerName || 'villageAgriConnect User',
        BLUEPRINT_LIMITS.DISPLAY_NAME_MAX,
      ),
      photoUrl: clampStr(params.photoUrl, BLUEPRINT_LIMITS.PHOTO_URL_MAX),
      role: safeRole,
      allowedRoles: resolvedAllowedRoles,
      farmerDisplayName: resolvedFarmerName,
      farmerLocation: clampStr(
        params.farmerLocation ?? params.existingProfile?.farmerLocation ?? params.location,
        BLUEPRINT_LIMITS.LOCATION_MAX,
      ),
      farmerDistrict: clampStr(
        params.farmerDistrict ?? params.existingProfile?.farmerDistrict ?? params.district,
        BLUEPRINT_LIMITS.DISTRICT_MAX,
      ),
      providerDisplayName: resolvedProviderName,
      providerPhotoUrl: clampStr(
        params.providerPhotoUrl ?? params.existingProfile?.providerPhotoUrl ?? params.photoUrl,
        BLUEPRINT_LIMITS.PHOTO_URL_MAX,
      ),
      providerLocation: clampStr(
        params.providerLocation ?? params.existingProfile?.providerLocation ?? params.location,
        BLUEPRINT_LIMITS.LOCATION_MAX,
      ),
      providerDistrict: clampStr(
        params.providerDistrict ?? params.existingProfile?.providerDistrict ?? params.district,
        BLUEPRINT_LIMITS.DISTRICT_MAX,
      ),
      location: clampStr(params.location.trim() || 'Mandya Central', BLUEPRINT_LIMITS.LOCATION_MAX),
      district: clampStr(params.district.trim() || 'Mandya', BLUEPRINT_LIMITS.DISTRICT_MAX),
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
        ...(params.existingProfile.allowedRoles ? { allowedRoles: profilePayload.allowedRoles } : {}),
        farmerDisplayName: profilePayload.farmerDisplayName,
        farmerLocation: profilePayload.farmerLocation,
        farmerDistrict: profilePayload.farmerDistrict,
        providerDisplayName: profilePayload.providerDisplayName,
        providerPhotoUrl: profilePayload.providerPhotoUrl,
        providerLocation: profilePayload.providerLocation,
        providerDistrict: profilePayload.providerDistrict,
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
      providerPhone: clampStr(params.providerPhone ?? params.phone, BLUEPRINT_LIMITS.PHONE_MAX),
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
    const q = query(collection(db, 'services'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ServiceListing);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'services');
  }
}

export function subscribeToActiveServices(
  onUpdate: (items: ServiceListing[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(collection(db, 'services'), where('isActive', '==', true), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as ServiceListing));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'services');
    },
  );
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
}): Promise<string> {
  const id = params.existing ? params.existing.id : makeId('svc');
  const cleanPhotos = (params.photoUrls ?? [])
    .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    .slice(0, BLUEPRINT_LIMITS.PHOTO_ARRAY_MAX)
    .map((u) => u.slice(0, BLUEPRINT_LIMITS.PHOTO_ITEM_MAX));

  const resolvedListingType: ListingType =
    params.listingType ?? (params.categoryId === 'tractor' ? 'tractor' : 'service');

  const rawSvcLat = Number(params.lat);
  const rawSvcLng = Number(params.lng);
  const safeSvcLat = Number.isFinite(rawSvcLat) ? Math.max(-90, Math.min(90, rawSvcLat)) : 12.5218;
  const safeSvcLng = Number.isFinite(rawSvcLng) ? Math.max(-180, Math.min(180, rawSvcLng)) : 76.8951;
  const cleanLoc = clampStr(params.location, BLUEPRINT_LIMITS.LOCATION_MAX);
  const cleanDist = clampStr(params.district, BLUEPRINT_LIMITS.DISTRICT_MAX);

  const payloadFields = {
    providerName: clampStr(params.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Service Provider',
    listingType: resolvedListingType,
    categoryId: sanitizeId(params.categoryId),
    categoryName: clampStr(params.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX) || 'Tractor',
    subcategory: clampStr(params.subcategory, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
    title: clampStr(params.title, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
    brand: clampStr(params.brand ?? '', BLUEPRINT_LIMITS.BRAND_MAX),
    horsepower: Math.max(0, Math.min(1000, Number(params.horsepower) || 0)),
    tractorCategory: clampStr(params.tractorCategory ?? '', BLUEPRINT_LIMITS.TRACTOR_CAT_MAX),
    description: clampStr(params.description, BLUEPRINT_LIMITS.SERVICE_DESC_MAX),
    price: Math.max(0, Number(params.price) || 0),
    priceUnit: params.priceUnit,
    pricePerHour: Math.max(0, Number(params.pricePerHour) || 0),
    pricePerAcre: Math.max(0, Number(params.pricePerAcre) || 0),
    pricePerDay: Math.max(0, Number(params.pricePerDay) || 0),
    additionalCharges: clampStr(params.additionalCharges ?? '', BLUEPRINT_LIMITS.ADDITIONAL_CHARGES_MAX),
    location: cleanLoc.length >= 2 ? cleanLoc : 'Mandya Central',
    district: cleanDist.length >= 2 ? cleanDist : 'Mandya',
    lat: safeSvcLat,
    lng: safeSvcLng,
    coverageRadiusKm: Math.max(1, Math.min(500, Number(params.coverageRadiusKm) || 25)),
    equipmentDetails: clampStr(params.equipmentDetails, BLUEPRINT_LIMITS.EQUIPMENT_MAX),
    licenceInfo: clampStr(params.licenceInfo, BLUEPRINT_LIMITS.LICENCE_MAX),
    imageKey: clampStr(params.imageKey, 200),
    photoUrls: cleanPhotos,
    isAvailable: params.isAvailable,
    isDisabled: Boolean(params.isDisabled),
  };

  try {
    const ref = doc(db, 'services', id);
    if (!params.existing) {
      await setDoc(ref, {
        id,
        providerId: params.providerId,
        providerVerified: params.providerVerified,
        ...payloadFields,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payloadFields,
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

export async function toggleServiceDisabled(serviceId: string, isDisabled: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'services', serviceId), {
      isDisabled,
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
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function sortBookingsNewest(items: Booking[]): Booking[] {
  return [...items].sort((a, b) => timestampMillis(b.createdAt) - timestampMillis(a.createdAt));
}

function sortNotificationsNewest(items: AppNotification[]): AppNotification[] {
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

export function subscribeToFarmerBookings(
  farmerId: string,
  onUpdate: (items: Booking[]) => void,
): () => void {
  const q = query(collection(db, 'bookings'), where('farmerId', '==', farmerId), limit(60));
  return onSnapshot(
    q,
    (snap) => onUpdate(sortBookingsNewest(snap.docs.map((d) => d.data() as Booking))),
    (error) => handleFirestoreError(error, OperationType.LIST, 'bookings'),
  );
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

export function subscribeToProviderBookings(
  providerId: string,
  onUpdate: (items: Booking[]) => void,
): () => void {
  const q = query(collection(db, 'bookings'), where('providerId', '==', providerId), limit(60));
  return onSnapshot(
    q,
    (snap) => onUpdate(sortBookingsNewest(snap.docs.map((d) => d.data() as Booking))),
    (error) => handleFirestoreError(error, OperationType.LIST, 'bookings'),
  );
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
  farmerLat?: number;
  farmerLng?: number;
  locationPermissionGranted?: boolean;
  serviceType?: ServiceBookingType;
  serviceDetails?: ServiceBookingDetails;
  scheduledDate: string;
  scheduledTime: string;
  serviceLocation: string;
  quantity: number;
  selectedPriceUnit?: PriceUnit;
  selectedUnitPrice?: number;
  notes: string;
  payNowTestMode: boolean;
}): Promise<string> {
  const bookingId = makeId('bkg');
  const providerNotifId = makeId('ntf');
  const farmerNotifId = makeId('ntf');
  try {
    const batch = writeBatch(db);
    const rawQty = Number(params.quantity);
    const quantity = Number.isFinite(rawQty)
      ? Math.max(0.5, Math.min(10000, Math.round(rawQty * 10) / 10))
      : 1;
    const unitPrice = Math.max(0, Number(params.selectedUnitPrice ?? params.service.price) || 0);
    const priceUnit = params.selectedPriceUnit ?? params.service.priceUnit;
    const totalAmount = Math.round(unitPrice * quantity);
    const paymentStatus: PaymentStatus = params.payNowTestMode ? 'paid_test' : 'pending';
    const paymentRef = params.payNowTestMode ? `TEST-PAY-${Date.now().toString().slice(-6)}` : 'PAY-ON-SERVICE';
    const deadline = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    const resolvedServiceType = params.serviceType ?? getBookingTypeForService(params.service);
    const cleanDetails = sanitizeServiceDetails(params.serviceDetails);
    const permissionGranted = params.locationPermissionGranted === true;
    const hasValidCoords =
      permissionGranted &&
      typeof params.farmerLat === 'number' &&
      typeof params.farmerLng === 'number' &&
      Number.isFinite(params.farmerLat) &&
      Number.isFinite(params.farmerLng);

    const detailSnippet = [
      cleanDetails?.tractorType,
      cleanDetails?.machineType,
      cleanDetails?.sprayingType,
      cleanDetails?.irrigationType,
      cleanDetails?.workType,
      cleanDetails?.workerCount ? `${cleanDetails.workerCount} workers` : '',
      cleanDetails?.cropType,
      cleanDetails?.landArea ? `${cleanDetails.landArea} acres` : '',
    ]
      .filter(Boolean)
      .slice(0, 3)
      .join(' · ');

    batch.set(doc(db, 'bookings', bookingId), {
      id: bookingId,
      serviceId: params.service.id,
      serviceTitle: clampStr(params.service.title, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
      categoryName: clampStr(params.service.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
      serviceType: resolvedServiceType,
      ...(cleanDetails ? { serviceDetails: cleanDetails } : {}),
      equipmentDetails: clampStr(
        params.service.equipmentDetails ||
          [params.service.brand, params.service.horsepower ? `${params.service.horsepower} HP` : '']
            .filter(Boolean)
            .join(' · '),
        BLUEPRINT_LIMITS.EQUIPMENT_MAX,
      ),
      farmerId: params.farmerId,
      farmerName: clampStr(params.farmerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      farmerPhone: clampStr(params.farmerPhone || 'Not provided', BLUEPRINT_LIMITS.PHONE_MAX),
      locationPermissionGranted: permissionGranted,
      ...(hasValidCoords ? { farmerLat: params.farmerLat, farmerLng: params.farmerLng } : {}),
      providerId: params.service.providerId,
      providerName: clampStr(params.service.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      scheduledDate: clampStr(params.scheduledDate, 20),
      scheduledTime: clampStr(params.scheduledTime, 30),
      serviceLocation: clampStr(params.serviceLocation, 200),
      quantity,
      priceUnit: clampStr(priceUnit, 20),
      unitPrice,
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

    batch.set(doc(db, 'notifications', providerNotifId), {
      id: providerNotifId,
      recipientId: params.service.providerId,
      senderId: params.farmerId,
      bookingId,
      title: clampStr(`New Request — ${params.service.categoryName}`, BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX),
      message: clampStr(
        `${params.farmerName} requested ${params.service.title} (${detailSnippet || `${quantity} ${priceUnit}`}) for ${params.scheduledDate} at ${params.scheduledTime}.`,
        BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX,
      ),
      type: 'booking_request' as NotificationType,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    // Self-confirmation notification for Farmer (Module 10: Booking submitted)
    if (params.farmerId !== params.service.providerId) {
      batch.set(doc(db, 'notifications', farmerNotifId), {
        id: farmerNotifId,
        recipientId: params.farmerId,
        senderId: params.farmerId,
        bookingId,
        title: clampStr(
          `Booking Submitted — ${params.service.title}`,
          BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX,
        ),
        message: clampStr(
          `Request sent to ${params.service.providerName} for ${params.scheduledDate} (${params.scheduledTime}).`,
          BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX,
        ),
        type: 'booking_request' as NotificationType,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }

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
  rejectionReason?: string;
  providerPhone?: string;
  providerPhotoUrl?: string;
}): Promise<void> {
  const { booking, actorUid, actorRole, nextStatus, rejectionReason, providerPhone, providerPhotoUrl } = params;
  const notifId = makeId('ntf');
  const bookingRef = doc(db, 'bookings', booking.id);
  const notifRef = doc(db, 'notifications', notifId);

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

  try {
    // Atomic transaction for accept/reject prevents double-acceptance or stale state overwrites (Module 8)
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookingRef);
      if (!snap.exists()) {
        throw new Error('Booking no longer exists.');
      }
      const liveBooking = snap.data() as Booking;

      if (actorRole === 'provider' && (nextStatus === 'accepted' || nextStatus === 'rejected')) {
        if (liveBooking.status !== 'pending') {
          throw new Error(`This booking was already ${liveBooking.status}.`);
        }
      }

      let nextPaymentStatus: PaymentStatus = liveBooking.paymentStatus;
      if ((nextStatus === 'cancelled' || nextStatus === 'rejected') && liveBooking.paymentStatus === 'paid_test') {
        nextPaymentStatus = 'refunded';
      }

      const updateFields: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };

      if (nextStatus === 'accepted' && actorRole === 'provider') {
        updateFields.paymentStatus = nextPaymentStatus;
        if (providerPhone) {
          updateFields.providerPhone = clampStr(providerPhone, BLUEPRINT_LIMITS.PHONE_MAX);
        }
        if (providerPhotoUrl) {
          updateFields.providerPhotoUrl = clampStr(providerPhotoUrl, BLUEPRINT_LIMITS.PHOTO_URL_MAX);
        }
      } else if (nextStatus === 'rejected' && actorRole === 'provider') {
        updateFields.paymentStatus = nextPaymentStatus;
        if (rejectionReason !== undefined) {
          updateFields.rejectionReason = clampStr(rejectionReason, BLUEPRINT_LIMITS.REJECTION_REASON_MAX);
        }
      } else if (nextStatus === 'cancelled' || actorRole === 'admin') {
        updateFields.paymentStatus = nextPaymentStatus;
      }

      tx.update(bookingRef, updateFields);

      const cleanReason = clampStr(rejectionReason ?? '', BLUEPRINT_LIMITS.REJECTION_REASON_MAX);
      const msgText =
        nextStatus === 'rejected' && cleanReason
          ? `${statusText[nextStatus]}. Reason: ${cleanReason}`
          : nextPaymentStatus === 'refunded'
            ? `${statusText[nextStatus]}. Payment refund initiated (${liveBooking.paymentRef}).`
            : `${statusText[nextStatus]} scheduled for ${liveBooking.scheduledDate}.`;

      tx.set(notifRef, {
        id: notifId,
        recipientId,
        senderId: actorUid,
        bookingId: liveBooking.id,
        title: clampStr(statusText[nextStatus], BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX),
        message: clampStr(msgText, BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX),
        type: notifTypeMap[nextStatus],
        isRead: false,
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('already')) {
      throw error;
    }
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
    return sortNotificationsNewest(snap.docs.map((d) => d.data() as AppNotification));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export function subscribeToNotifications(
  uid: string,
  onUpdate: (items: AppNotification[]) => void,
): () => void {
  const q = query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => onUpdate(sortNotificationsNewest(snap.docs.map((d) => d.data() as AppNotification))),
    (error) => handleFirestoreError(error, OperationType.LIST, 'notifications'),
  );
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
          ? 'Your provider profile and listings are now verified on villageAgriConnect.'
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

    for (let i = 0; i < SAMPLE_MARKETPLACE_SERVICES.length; i += 10) {
      const chunk = SAMPLE_MARKETPLACE_SERVICES.slice(i, i + 10);
      const svcBatch = writeBatch(db);
      chunk.forEach((svc) => {
        const ref = doc(db, 'services', svc.id);
        const existing = existingSvcs.get(svc.id);
        if (!existing) {
          svcBatch.set(ref, {
            ...svc,
            providerId: svc.providerId || adminUid || 'demo_provider_mandya',
            isDisabled: Boolean(svc.isDisabled),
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
            isDisabled: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          svcBatch.update(ref, {
            providerVerified: svc.providerVerified,
            isActive: true,
            isAvailable: svc.isAvailable,
            isDisabled: false,
            updatedAt: serverTimestamp(),
          });
        }
      });
      await svcBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories & services');
  }
}

export async function ensureServiceDocInFirestore(svc: ServiceListing): Promise<void> {
  try {
    const ref = doc(db, 'services', svc.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...svc,
        isDisabled: Boolean(svc.isDisabled),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `services/${svc.id}`);
  }
}

export async function seedDemoWorkspaceForFirebaseUser(params: {
  uid: string;
  role: UserRole;
  isAdmin: boolean;
  isVerifiedProvider: boolean;
  farmerName: string;
  farmerPhone: string;
  providerName: string;
  businessName: string;
  providerPhone: string;
  existingAddresses: SavedAddress[];
  existingServices: ServiceListing[];
  existingBookings: Booking[];
}): Promise<void> {
  const {
    uid,
    role,
    isAdmin,
    isVerifiedProvider,
    farmerName,
    farmerPhone,
    providerName,
    businessName,
    providerPhone,
    existingAddresses,
    existingServices,
    existingBookings,
  } = params;

  const existingAddrIds = new Set(existingAddresses.map((a) => a.id));
  const hasDefaultForRole = existingAddresses.some((a) => a.roleType === role && a.isDefault);

  if (role === 'provider') {
    const dataset = buildDemoProviderDataset({
      uid,
      providerName: providerName || 'Mahesh Kumar',
      businessName: businessName || 'Kaveri Agro Machinery',
      providerPhone: providerPhone || '+91 98450 22222',
    });

    const addrsToCreate = dataset.addresses.filter((a) => !existingAddrIds.has(a.id));
    if (addrsToCreate.length > 0) {
      const addrBatch = writeBatch(db);
      addrsToCreate.forEach((a, idx) => {
        addrBatch.set(doc(db, 'users', uid, 'addresses', a.id), {
          ...a,
          isDefault: !hasDefaultForRole && idx === 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await addrBatch.commit();
    }

    const existingSvcIds = new Set(existingServices.map((s) => s.id));
    const svcsToCreate = dataset.services.filter((s) => !existingSvcIds.has(s.id));
    for (let i = 0; i < svcsToCreate.length; i += 10) {
      const chunk = svcsToCreate.slice(i, i + 10);
      const svcBatch = writeBatch(db);
      chunk.forEach((s) => {
        svcBatch.set(doc(db, 'services', s.id), {
          ...s,
          providerId: uid,
          providerVerified: isAdmin || isVerifiedProvider,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await svcBatch.commit();
    }

    const existingBkgIds = new Set(existingBookings.map((b) => b.id));
    const targetBookings = dataset.bookings
      .filter((b) => !existingBkgIds.has(b.id))
      .slice(0, 5);

    if (targetBookings.length > 0) {
      const createBatch = writeBatch(db);
      targetBookings.forEach((b) => {
        const cleanDetails = sanitizeServiceDetails(b.serviceDetails);
        const resolvedType =
          b.serviceType ??
          getBookingTypeForService({
            categoryId: '',
            categoryName: b.categoryName,
            title: b.serviceTitle,
          });
        createBatch.set(doc(db, 'bookings', b.id), {
          id: b.id,
          serviceId: b.serviceId,
          serviceTitle: clampStr(b.serviceTitle, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
          categoryName: clampStr(b.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
          serviceType: resolvedType,
          ...(cleanDetails ? { serviceDetails: cleanDetails } : {}),
          equipmentDetails: clampStr(b.equipmentDetails ?? '', BLUEPRINT_LIMITS.EQUIPMENT_MAX),
          farmerId: uid,
          farmerName: clampStr(b.farmerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          farmerPhone: clampStr(b.farmerPhone, BLUEPRINT_LIMITS.PHONE_MAX),
          locationPermissionGranted: b.locationPermissionGranted ?? true,
          ...(typeof b.farmerLat === 'number' && typeof b.farmerLng === 'number'
            ? { farmerLat: b.farmerLat, farmerLng: b.farmerLng }
            : {}),
          providerId: uid,
          providerName: clampStr(b.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          scheduledDate: b.scheduledDate,
          scheduledTime: b.scheduledTime,
          serviceLocation: clampStr(b.serviceLocation, 200),
          quantity: b.quantity,
          priceUnit: b.priceUnit,
          unitPrice: b.unitPrice,
          totalAmount: b.totalAmount,
          paymentStatus: b.paymentStatus === 'refunded' ? 'paid_test' : b.paymentStatus,
          paymentRef: b.paymentRef,
          status: 'pending',
          notes: clampStr(b.notes, BLUEPRINT_LIMITS.NOTES_MAX),
          hasReview: false,
          responseDeadlineAt: b.responseDeadlineAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await createBatch.commit();

      const safeProviderPhone = clampStr(providerPhone || '+91 98450 22222', BLUEPRINT_LIMITS.PHONE_MAX);
      for (const b of targetBookings) {
        const ref = doc(db, 'bookings', b.id);
        if (b.status === 'accepted') {
          await updateDoc(ref, {
            status: 'accepted',
            providerPhone: safeProviderPhone,
            updatedAt: serverTimestamp(),
          });
        } else if (b.status === 'active') {
          await updateDoc(ref, {
            status: 'accepted',
            providerPhone: safeProviderPhone,
            updatedAt: serverTimestamp(),
          });
          await updateDoc(ref, {
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        } else if (b.status === 'completed') {
          await updateDoc(ref, {
            status: 'accepted',
            providerPhone: safeProviderPhone,
            updatedAt: serverTimestamp(),
          });
          await updateDoc(ref, {
            status: 'completed',
            updatedAt: serverTimestamp(),
          });
        } else if (b.status === 'rejected') {
          await updateDoc(ref, {
            status: 'rejected',
            paymentStatus: 'refunded',
            rejectionReason: clampStr(
              b.rejectionReason || 'Outside service coverage radius for this slot.',
              BLUEPRINT_LIMITS.REJECTION_REASON_MAX,
            ),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const notifBatch = writeBatch(db);
      dataset.notifications.slice(0, 2).forEach((n) => {
        const nid = makeId('ntf');
        notifBatch.set(doc(db, 'notifications', nid), {
          id: nid,
          recipientId: uid,
          senderId: uid,
          bookingId: n.bookingId,
          title: clampStr(n.title, BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX),
          message: clampStr(n.message, BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX),
          type: n.type,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      });
      await notifBatch.commit();
    }
    return;
  }

  // Farmer demo seeding
  const farmerDataset = buildDemoFarmerDataset({
    uid,
    farmerName: farmerName || 'Ramesh Gowda',
    farmerPhone: farmerPhone || '+91 98450 11111',
  });

  const farmerAddrsToCreate = farmerDataset.addresses.filter((a) => !existingAddrIds.has(a.id));
  if (farmerAddrsToCreate.length > 0) {
    const addrBatch = writeBatch(db);
    farmerAddrsToCreate.forEach((a, idx) => {
      addrBatch.set(doc(db, 'users', uid, 'addresses', a.id), {
        ...a,
        isDefault: !hasDefaultForRole && idx === 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await addrBatch.commit();
  }

  if (isAdmin) {
    await adminSeedCatalog(uid);
  }

  const liveServices = await fetchActiveServices();
  const liveSvcIds = new Set(liveServices.map((s) => s.id));
  const existingFarmerBkgIds = new Set(existingBookings.map((b) => b.id));
  const bookableDemos = farmerDataset.bookings
    .filter((b) => liveSvcIds.has(b.serviceId) && !existingFarmerBkgIds.has(b.id))
    .slice(0, 4);

  if (bookableDemos.length > 0) {
    const createBatch = writeBatch(db);
    bookableDemos.forEach((b) => {
      const matchedSvc = liveServices.find((s) => s.id === b.serviceId);
      const cleanDetails = sanitizeServiceDetails(b.serviceDetails);
      const resolvedType =
        b.serviceType ??
        getBookingTypeForService({
          categoryId: matchedSvc?.categoryId ?? '',
          categoryName: b.categoryName,
          title: b.serviceTitle,
        });
      createBatch.set(doc(db, 'bookings', b.id), {
        id: b.id,
        serviceId: b.serviceId,
        serviceTitle: clampStr(b.serviceTitle, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
        categoryName: clampStr(b.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
        serviceType: resolvedType,
        ...(cleanDetails ? { serviceDetails: cleanDetails } : {}),
        equipmentDetails: clampStr(b.equipmentDetails ?? '', BLUEPRINT_LIMITS.EQUIPMENT_MAX),
        farmerId: uid,
        farmerName: clampStr(farmerName || 'Ramesh Gowda', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        farmerPhone: clampStr(farmerPhone || '+91 98450 11111', BLUEPRINT_LIMITS.PHONE_MAX),
        locationPermissionGranted: b.locationPermissionGranted ?? true,
        ...(typeof b.farmerLat === 'number' && typeof b.farmerLng === 'number'
          ? { farmerLat: b.farmerLat, farmerLng: b.farmerLng }
          : {}),
        providerId: matchedSvc?.providerId ?? b.providerId,
        providerName: clampStr(b.providerName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        scheduledDate: b.scheduledDate,
        scheduledTime: b.scheduledTime,
        serviceLocation: clampStr(b.serviceLocation, 200),
        quantity: b.quantity,
        priceUnit: b.priceUnit,
        unitPrice: b.unitPrice,
        totalAmount: b.totalAmount,
        paymentStatus: b.paymentStatus,
        paymentRef: b.paymentRef,
        status: 'pending',
        notes: clampStr(b.notes, BLUEPRINT_LIMITS.NOTES_MAX),
        hasReview: false,
        responseDeadlineAt: b.responseDeadlineAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await createBatch.commit();

    if (isAdmin) {
      for (const b of bookableDemos) {
        if (b.status === 'accepted' || b.status === 'active' || b.status === 'completed') {
          await updateDoc(doc(db, 'bookings', b.id), {
            status: b.status,
            providerPhone: clampStr(b.providerPhone || '+91 98450 22222', BLUEPRINT_LIMITS.PHONE_MAX),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    const notifBatch = writeBatch(db);
    farmerDataset.notifications.slice(0, 2).forEach((n) => {
      const nid = makeId('ntf');
      notifBatch.set(doc(db, 'notifications', nid), {
        id: nid,
        recipientId: uid,
        senderId: uid,
        bookingId: n.bookingId,
        title: clampStr(n.title, BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX),
        message: clampStr(n.message, BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX),
        type: n.type,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    });
    await notifBatch.commit();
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

function clampLat(val: number, fallback = 12.5218): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(-90, Math.min(90, n)) : fallback;
}

function clampLng(val: number, fallback = 76.8951): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.max(-180, Math.min(180, n)) : fallback;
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
  const safeProvLat = clampLat(providerLat);
  const safeProvLng = clampLng(providerLng);
  const hubFallback = getHubCoordsForLocation(booking.serviceLocation);
  const canShareFarmerCoords = booking.locationPermissionGranted === true;
  const safeFarmLat = clampLat(canShareFarmerCoords ? farmerLat : hubFallback.lat, hubFallback.lat);
  const safeFarmLng = clampLat(canShareFarmerCoords ? farmerLng : hubFallback.lng, hubFallback.lng);

  if (!auth.currentUser || booking.providerId.startsWith('demo_provider_')) {
    const existing = readLocalTracking(booking.id);
    writeLocalTracking({
      bookingId: booking.id,
      farmerId: booking.farmerId,
      providerId: booking.providerId,
      providerLat: safeProvLat,
      providerLng: safeProvLng,
      farmerLat: existing?.farmerLat ?? safeFarmLat,
      farmerLng: existing?.farmerLng ?? safeFarmLng,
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
        providerLat: safeProvLat,
        providerLng: safeProvLng,
        farmerLat: safeFarmLat,
        farmerLng: safeFarmLng,
        sharingActive,
        statusNote: safeNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        providerLat: safeProvLat,
        providerLng: safeProvLng,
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
  const safeFarmLat = clampLat(farmerLat);
  const safeFarmLng = clampLng(farmerLng);
  const safeProvLat = clampLat(fallbackProviderLat);
  const safeProvLng = clampLng(fallbackProviderLng);

  if (!auth.currentUser || booking.providerId.startsWith('demo_provider_')) {
    const existing = readLocalTracking(booking.id);
    writeLocalTracking({
      bookingId: booking.id,
      farmerId: booking.farmerId,
      providerId: booking.providerId,
      providerLat: existing?.providerLat ?? safeProvLat,
      providerLng: existing?.providerLng ?? safeProvLng,
      farmerLat: safeFarmLat,
      farmerLng: safeFarmLng,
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
        providerLat: safeProvLat,
        providerLng: safeProvLng,
        farmerLat: safeFarmLat,
        farmerLng: safeFarmLng,
        sharingActive: false,
        statusNote: 'Waiting for provider to share live location',
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        farmerLat: safeFarmLat,
        farmerLng: safeFarmLng,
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

  try {
    uniqueBookings.forEach((b) => {
      window.localStorage.removeItem(`agriconnect_local_tracking_${b.id}`);
    });
  } catch {
    // ignore storage errors
  }

  if (!auth.currentUser) return;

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
