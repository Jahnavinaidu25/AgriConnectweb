import crypto from 'node:crypto';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import type { AuthActor } from '../middleware/auth.ts';
import {
  AppNotification,
  BLUEPRINT_LIMITS,
  Booking,
  BookingStatus,
  ListingType,
  NotificationType,
  PaymentStatus,
  PriceUnit,
  ServiceBookingDetails,
  ServiceBookingType,
  ServiceListing,
  clampStr,
  sanitizeId,
  sanitizeServiceDetails,
} from '../types/marketplace.ts';
import {
  type RoleAuthMode,
  resolveListingPrice,
  validateRoleAuthAttempt,
} from '../utils/marketplaceRules.ts';
import { getDb, resetPool } from './index.ts';
import { bookings, notifications, services, users } from './schema.ts';

export function makeServerId(prefix: string): string {
  const rand = crypto.randomBytes(4).toString('hex');
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function isTransientDbUnavailableError(error: unknown): boolean {
  let curr: unknown = error;
  for (let depth = 0; depth < 5 && curr; depth++) {
    if (curr instanceof Error) {
      const code = (curr as { code?: string }).code;
      const msg = curr.message || '';
      if (
        code === 'ENOENT' ||
        code === 'ECONNREFUSED' ||
        code === 'ECONNRESET' ||
        code === 'EPIPE' ||
        code === 'ETIMEDOUT' ||
        code === '57P03' ||
        msg.includes('ENOENT') ||
        msg.includes('ECONNREFUSED') ||
        msg.includes('ECONNRESET') ||
        msg.includes('Connection terminated') ||
        msg.includes('socket hang up') ||
        msg.includes('starting up')
      ) {
        return true;
      }
      curr = (curr as { cause?: unknown }).cause;
    } else {
      break;
    }
  }
  return false;
}

const RETRY_DELAYS_MS = [450, 1000, 1800];

async function withDbRetry<T>(
  operation: (database: ReturnType<typeof getDb>) => Promise<T>,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await operation(getDb());
    } catch (error) {
      lastError = error;
      if (!isTransientDbUnavailableError(error) || attempt === RETRY_DELAYS_MS.length) {
        throw error;
      }
      await resetPool();
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
    }
  }
  throw lastError;
}

function logDbError(context: string, error: unknown): void {
  const root =
    error instanceof Error && (error as { cause?: unknown }).cause instanceof Error
      ? ((error as { cause?: unknown }).cause as Error)
      : error;
  const msg = root instanceof Error ? root.message : String(root);
  if (isTransientDbUnavailableError(error)) {
    console.info(`${context}: database socket unavailable after retries (${msg})`);
    return;
  }
  console.error(`${context}: ${msg}`);
}

export function resolveProviderRouting(rawProviderId: string): {
  canonicalProviderId: string;
  rawProviderId: string;
  defaultPhone: string;
} {
  const cleanRaw = sanitizeId(rawProviderId);
  return {
    canonicalProviderId: cleanRaw,
    rawProviderId: cleanRaw,
    defaultPhone: '',
  };
}

function getActorProviderAliases(actor: AuthActor): {
  uidMatches: string[];
  rawMatches: string[];
} {
  return {
    uidMatches: [actor.uid],
    rawMatches: [actor.uid],
  };
}

export function canActorAccessProviderBooking(actor: AuthActor, booking: Booking & { rawProviderId?: string }): boolean {
  if (actor.isAdmin) return true;
  const { uidMatches, rawMatches } = getActorProviderAliases(actor);
  if (uidMatches.includes(booking.providerId)) return true;
  if (booking.rawProviderId && rawMatches.includes(booking.rawProviderId)) return true;
  return false;
}

function mapRowToBooking(row: typeof bookings.$inferSelect): Booking {
  return {
    id: row.id,
    serviceId: row.serviceId,
    serviceTitle: row.serviceTitle,
    categoryName: row.categoryName,
    serviceType: (row.serviceType as ServiceBookingType) || 'other',
    ...(row.serviceDetails ? { serviceDetails: row.serviceDetails } : {}),
    ...(row.equipmentDetails ? { equipmentDetails: row.equipmentDetails } : {}),
    farmerId: row.farmerId,
    farmerName: row.farmerName,
    farmerPhone: row.farmerPhone,
    ...(typeof row.farmerLat === 'number' ? { farmerLat: row.farmerLat } : {}),
    ...(typeof row.farmerLng === 'number' ? { farmerLng: row.farmerLng } : {}),
    locationPermissionGranted: row.locationPermissionGranted,
    providerId: row.providerId,
    providerName: row.providerName,
    ...(row.providerPhone ? { providerPhone: row.providerPhone } : {}),
    ...(row.providerPhotoUrl ? { providerPhotoUrl: row.providerPhotoUrl } : {}),
    scheduledDate: row.scheduledDate,
    scheduledTime: row.scheduledTime,
    serviceLocation: row.serviceLocation,
    quantity: row.quantity,
    priceUnit: row.priceUnit,
    unitPrice: row.unitPrice,
    totalAmount: row.totalAmount,
    paymentStatus: (row.paymentStatus as PaymentStatus) || 'pending',
    paymentRef: row.paymentRef,
    status: (row.status as BookingStatus) || 'pending',
    ...(row.rejectionReason ? { rejectionReason: row.rejectionReason } : {}),
    notes: row.notes,
    hasReview: row.hasReview,
    responseDeadlineAt: row.responseDeadlineAt,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapRowToService(row: typeof services.$inferSelect): ServiceListing {
  return {
    id: row.id,
    providerId: row.providerId,
    providerName: row.providerName,
    providerVerified: row.providerVerified,
    listingType: (row.listingType as ListingType) || 'service',
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    subcategory: row.subcategory,
    title: row.title,
    ...(row.brand ? { brand: row.brand } : {}),
    ...(row.horsepower ? { horsepower: row.horsepower } : {}),
    ...(row.tractorCategory ? { tractorCategory: row.tractorCategory } : {}),
    description: row.description,
    price: row.price,
    priceUnit: (row.priceUnit as PriceUnit) || 'hour',
    ...(row.pricePerHour ? { pricePerHour: row.pricePerHour } : {}),
    ...(row.pricePerAcre ? { pricePerAcre: row.pricePerAcre } : {}),
    ...(row.pricePerDay ? { pricePerDay: row.pricePerDay } : {}),
    ...(row.additionalCharges ? { additionalCharges: row.additionalCharges } : {}),
    location: row.location,
    district: row.district,
    lat: row.lat,
    lng: row.lng,
    coverageRadiusKm: row.coverageRadiusKm,
    equipmentDetails: row.equipmentDetails,
    licenceInfo: row.licenceInfo,
    imageKey: row.imageKey,
    photoUrls: Array.isArray(row.photoUrls) ? row.photoUrls : [],
    isAvailable: row.isAvailable,
    isDisabled: row.isDisabled,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapRowToNotification(row: typeof notifications.$inferSelect): AppNotification {
  return {
    id: row.id,
    recipientId: row.recipientId,
    senderId: row.senderId,
    bookingId: row.bookingId,
    title: row.title,
    message: row.message,
    type: (row.type as NotificationType) || 'booking_request',
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getUserRecordByUid(uid: string) {
  try {
    const rows = await withDbRetry((database) =>
      database.select().from(users).where(eq(users.uid, uid)).limit(1),
    );
    return rows[0] ?? null;
  } catch (error) {
    logDbError('Failed to fetch user record', error);
    return null;
  }
}

export async function upsertUserRecord(params: {
  uid: string;
  email?: string;
  phone?: string;
  providerPhone?: string;
  role?: string;
  displayName?: string;
  mode?: RoleAuthMode;
}) {
  const requestedRole = params.role === 'provider' ? 'provider' : 'farmer';
  const mode: RoleAuthMode = params.mode ?? 'sync';

  try {
    const existing = await withDbRetry((database) =>
      database.select().from(users).where(eq(users.uid, params.uid)).limit(1),
    );
    const existingRow = existing[0] ?? null;

    if (!existingRow && params.phone && params.phone.replace(/\D/g, '').length >= 10) {
      const cleanPhone = clampStr(params.phone, BLUEPRINT_LIMITS.PHONE_MAX);
      const phoneMatches = await withDbRetry((database) =>
        database.select().from(users).where(eq(users.phone, cleanPhone)).limit(2),
      );
      const oppositeMatch = phoneMatches.find(
        (row) => row.uid !== params.uid && row.role !== requestedRole,
      );
      if (oppositeMatch) {
        const oppLabel = oppositeMatch.role === 'provider' ? 'Service Provider' : 'Farmer';
        throw new Error(
          `Forbidden: This phone number is already registered as a ${oppLabel}. Please use the ${oppLabel} portal.`,
        );
      }
    }

    const authCheck = validateRoleAuthAttempt({
      existingRole: existingRow
        ? existingRow.role === 'provider'
          ? 'provider'
          : 'farmer'
        : null,
      requestedRole,
      mode,
    });

    if (!authCheck.ok) {
      if (authCheck.code === 'ACCOUNT_NOT_FOUND') {
        throw new Error(`NotFound: ${authCheck.message}`);
      }
      if (authCheck.code === 'DUPLICATE_REGISTRATION') {
        throw new Error(`Conflict: ${authCheck.message}`);
      }
      throw new Error(`Forbidden: ${authCheck.message}`);
    }

    if (mode === 'register_check') {
      return existingRow;
    }

    if (existingRow) {
      const [updated] = await withDbRetry((database) =>
        database
          .update(users)
          .set({
            ...(params.email !== undefined && params.email !== ''
              ? { email: clampStr(params.email, BLUEPRINT_LIMITS.EMAIL_MAX) }
              : {}),
            ...(params.phone !== undefined && params.phone !== ''
              ? { phone: clampStr(params.phone, BLUEPRINT_LIMITS.PHONE_MAX) }
              : {}),
            ...(params.providerPhone !== undefined && params.providerPhone !== ''
              ? { providerPhone: clampStr(params.providerPhone, BLUEPRINT_LIMITS.PHONE_MAX) }
              : {}),
            ...(params.displayName !== undefined && params.displayName !== ''
              ? { displayName: clampStr(params.displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) }
              : {}),
            updatedAt: new Date(),
          })
          .where(eq(users.uid, params.uid))
          .returning(),
      );
      return updated;
    }

    const [inserted] = await withDbRetry((database) =>
      database
        .insert(users)
        .values({
          uid: params.uid,
          email: clampStr(params.email ?? '', BLUEPRINT_LIMITS.EMAIL_MAX),
          phone: clampStr(params.phone ?? '', BLUEPRINT_LIMITS.PHONE_MAX),
          providerPhone: clampStr(params.providerPhone ?? '', BLUEPRINT_LIMITS.PHONE_MAX),
          role: requestedRole,
          displayName: clampStr(params.displayName ?? '', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
        })
        .returning(),
    );
    return inserted;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('Forbidden:') ||
        error.message.startsWith('Conflict:') ||
        error.message.startsWith('NotFound:'))
    ) {
      throw error;
    }
    logDbError('Database user upsert failed', error);
    throw new Error('Database operation failed. Please try again later.', { cause: error });
  }
}

export async function listActiveServicesFromDb(): Promise<ServiceListing[]> {
  try {
    const rows = await withDbRetry((database) =>
      database
        .select()
        .from(services)
        .where(eq(services.isActive, true))
        .orderBy(desc(services.updatedAt)),
    );
    return rows.map(mapRowToService);
  } catch (error) {
    logDbError('Failed to list services from database', error);
    throw new Error('Failed to load services. Please try again later.', { cause: error });
  }
}

export async function listProviderServicesFromDb(providerId: string): Promise<ServiceListing[]> {
  try {
    const rows = await withDbRetry((database) =>
      database
        .select()
        .from(services)
        .where(eq(services.providerId, providerId))
        .orderBy(desc(services.updatedAt)),
    );
    return rows.map(mapRowToService);
  } catch (error) {
    logDbError('Failed to list provider services from database', error);
    throw new Error('Failed to load provider services.', { cause: error });
  }
}

export async function upsertServiceInDb(
  actor: AuthActor,
  input: Partial<ServiceListing> & { id?: string; providerPhone?: string },
): Promise<ServiceListing> {
  try {
    const svcId = input.id ? sanitizeId(input.id) : makeServerId('svc');
    const cleanPhotos = Array.isArray(input.photoUrls)
      ? input.photoUrls
          .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
          .slice(0, BLUEPRINT_LIMITS.PHOTO_ARRAY_MAX)
          .map((u) => u.slice(0, BLUEPRINT_LIMITS.PHOTO_ITEM_MAX))
      : [];

    const actorUser = await getUserRecordByUid(actor.uid);
    if (actorUser && actorUser.role !== 'provider' && !actor.isAdmin) {
      throw new Error('Forbidden: Only Service Provider accounts can manage equipment or services.');
    }

    const existing = await withDbRetry((database) =>
      database.select().from(services).where(eq(services.id, svcId)).limit(1),
    );
    if (existing.length > 0 && existing[0].providerId !== actor.uid && !actor.isAdmin) {
      throw new Error('Forbidden: You do not own this service listing.');
    }

    const listingType: ListingType = input.listingType === 'tractor' ? 'tractor' : 'service';
    const priceUnit: PriceUnit = (input.priceUnit as PriceUnit) || 'hour';
    const resolvedPrice = resolveListingPrice({
      listingType,
      priceInput: input.price,
      pricePerHour: input.pricePerHour,
      pricePerAcre: input.pricePerAcre,
      pricePerDay: input.pricePerDay,
      priceUnit,
      fallbackPrice: listingType === 'tractor' ? 0 : 500,
    });

    const values = {
      id: svcId,
      providerId: existing[0]?.providerId ?? actor.uid,
      providerName: clampStr(input.providerName || 'Service Provider', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
      providerPhone: clampStr(input.providerPhone || actor.phone || '', BLUEPRINT_LIMITS.PHONE_MAX),
      providerVerified: Boolean(input.providerVerified),
      listingType,
      categoryId: sanitizeId(input.categoryId || 'tractor'),
      categoryName: clampStr(input.categoryName || 'Tractor', BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
      subcategory: clampStr(input.subcategory || '', BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
      title: clampStr(input.title || 'Agricultural Service', BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
      brand: clampStr(input.brand || '', BLUEPRINT_LIMITS.BRAND_MAX),
      horsepower: Math.max(0, Math.min(1000, Number(input.horsepower) || 0)),
      tractorCategory: clampStr(input.tractorCategory || '', BLUEPRINT_LIMITS.TRACTOR_CAT_MAX),
      description: clampStr(input.description || '', BLUEPRINT_LIMITS.SERVICE_DESC_MAX),
      price: resolvedPrice,
      priceUnit: clampStr(priceUnit, 20),
      pricePerHour: Math.max(0, Math.round(Number(input.pricePerHour) || 0)),
      pricePerAcre: Math.max(0, Math.round(Number(input.pricePerAcre) || 0)),
      pricePerDay: Math.max(0, Math.round(Number(input.pricePerDay) || 0)),
      additionalCharges: clampStr(input.additionalCharges || '', BLUEPRINT_LIMITS.ADDITIONAL_CHARGES_MAX),
      location: clampStr(input.location || 'Mandya Central', BLUEPRINT_LIMITS.LOCATION_MAX),
      district: clampStr(input.district || 'Mandya', BLUEPRINT_LIMITS.DISTRICT_MAX),
      lat: Number.isFinite(Number(input.lat)) ? Number(input.lat) : 12.5218,
      lng: Number.isFinite(Number(input.lng)) ? Number(input.lng) : 76.8951,
      coverageRadiusKm: Math.max(1, Math.min(500, Math.round(Number(input.coverageRadiusKm) || 25))),
      equipmentDetails: clampStr(input.equipmentDetails || '', BLUEPRINT_LIMITS.EQUIPMENT_MAX),
      licenceInfo: clampStr(input.licenceInfo || '', BLUEPRINT_LIMITS.LICENCE_MAX),
      imageKey: clampStr(input.imageKey || 'tractor_hero', 200),
      photoUrls: cleanPhotos,
      isAvailable: input.isAvailable ?? true,
      isDisabled: Boolean(input.isDisabled),
      isActive: input.isActive ?? true,
    };

    const [saved] = await withDbRetry((database) =>
      database
        .insert(services)
        .values(values)
        .onConflictDoUpdate({
          target: services.id,
          set: {
            ...values,
            updatedAt: new Date(),
          },
        })
        .returning(),
    );

    return mapRowToService(saved);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Forbidden:')) {
      throw error;
    }
    logDbError('Failed to upsert service in database', error);
    throw new Error('Failed to save service listing.', { cause: error });
  }
}

export async function updateServiceFlagsInDb(
  actor: AuthActor,
  serviceId: string,
  patch: { isAvailable?: boolean; isDisabled?: boolean },
): Promise<ServiceListing | null> {
  try {
    const actorUser = await getUserRecordByUid(actor.uid);
    if (actorUser && actorUser.role !== 'provider' && !actor.isAdmin) {
      throw new Error('Forbidden: Only Service Provider accounts can manage equipment or services.');
    }
    const cleanId = sanitizeId(serviceId);
    const existing = await withDbRetry((database) =>
      database.select().from(services).where(eq(services.id, cleanId)).limit(1),
    );
    if (existing.length === 0) return null;
    if (existing[0].providerId !== actor.uid && !actor.isAdmin) {
      throw new Error('Forbidden: You do not own this service listing.');
    }

    const [updated] = await withDbRetry((database) =>
      database
        .update(services)
        .set({
          ...(typeof patch.isAvailable === 'boolean' ? { isAvailable: patch.isAvailable } : {}),
          ...(typeof patch.isDisabled === 'boolean' ? { isDisabled: patch.isDisabled } : {}),
          updatedAt: new Date(),
        })
        .where(eq(services.id, cleanId))
        .returning(),
    );

    return updated ? mapRowToService(updated) : null;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Forbidden:')) {
      throw error;
    }
    logDbError('Failed to update service flags', error);
    throw new Error('Failed to update service listing.', { cause: error });
  }
}

export async function deleteServiceInDb(actor: AuthActor, serviceId: string): Promise<boolean> {
  try {
    const actorUser = await getUserRecordByUid(actor.uid);
    if (actorUser && actorUser.role !== 'provider' && !actor.isAdmin) {
      throw new Error('Forbidden: Only Service Provider accounts can delete equipment or services.');
    }
    const cleanId = sanitizeId(serviceId);
    const existing = await withDbRetry((database) =>
      database.select().from(services).where(eq(services.id, cleanId)).limit(1),
    );
    if (existing.length === 0) return false;
    if (existing[0].providerId !== actor.uid && !actor.isAdmin) {
      throw new Error('Forbidden: You do not own this service listing.');
    }
    await withDbRetry((database) => database.delete(services).where(eq(services.id, cleanId)));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Forbidden:')) {
      throw error;
    }
    logDbError('Failed to delete service listing', error);
    throw new Error('Failed to delete service listing.', { cause: error });
  }
}

export async function getActorBookingsAndNotifications(actor: AuthActor): Promise<{
  farmerBookings: Booking[];
  providerBookings: Booking[];
  notifications: AppNotification[];
}> {
  try {
    const { uidMatches, rawMatches } = getActorProviderAliases(actor);
    const providerCondition = or(
      inArray(bookings.providerId, uidMatches),
      inArray(bookings.rawProviderId, rawMatches),
    );

    const [farmerRows, providerRows, notifRows] = await withDbRetry((database) =>
      Promise.all([
        database
          .select()
          .from(bookings)
          .where(eq(bookings.farmerId, actor.uid))
          .orderBy(desc(bookings.createdAt))
          .limit(100),
        database
          .select()
          .from(bookings)
          .where(providerCondition)
          .orderBy(desc(bookings.createdAt))
          .limit(100),
        database
          .select()
          .from(notifications)
          .where(inArray(notifications.recipientId, uidMatches))
          .orderBy(desc(notifications.createdAt))
          .limit(80),
      ]),
    );

    return {
      farmerBookings: farmerRows.map(mapRowToBooking),
      providerBookings: providerRows.map(mapRowToBooking),
      notifications: notifRows.map(mapRowToNotification),
    };
  } catch (error) {
    logDbError('Failed to fetch actor bookings', error);
    throw new Error('Failed to fetch bookings. Please try again later.', { cause: error });
  }
}

export interface CreateBookingInput {
  id?: string;
  serviceId: string;
  serviceTitle: string;
  categoryName: string;
  serviceType?: ServiceBookingType;
  serviceDetails?: ServiceBookingDetails;
  equipmentDetails?: string;
  farmerName: string;
  farmerPhone: string;
  farmerLat?: number;
  farmerLng?: number;
  locationPermissionGranted?: boolean;
  providerId: string;
  providerName: string;
  providerPhone?: string;
  scheduledDate: string;
  scheduledTime: string;
  serviceLocation: string;
  quantity: number;
  priceUnit: string;
  unitPrice: number;
  notes?: string;
  payNowTestMode?: boolean;
}

export async function createBookingInDb(
  actor: AuthActor,
  input: CreateBookingInput,
): Promise<{
  booking: Booking;
  farmerNotification: AppNotification | null;
  providerNotification: AppNotification;
  rawProviderId: string;
}> {
  const bookingId =
    input.id && BLUEPRINT_LIMITS.ID_PATTERN.test(input.id) ? input.id : makeServerId('bkg');
  const rawQty = Number(input.quantity);
  const quantity = Number.isFinite(rawQty)
    ? Math.max(0.5, Math.min(10000, Math.round(rawQty * 10) / 10))
    : 1;
  const unitPrice = Math.max(0, Math.round(Number(input.unitPrice) || 0));
  const totalAmount = Math.round(unitPrice * quantity);
  const paymentStatus: PaymentStatus = input.payNowTestMode ? 'paid_test' : 'pending';
  const paymentRef = input.payNowTestMode
    ? `PAID-ONLINE-${Date.now().toString().slice(-6)}`
    : 'PAY-ON-SPOT';
  const cleanDetails = sanitizeServiceDetails(input.serviceDetails);
  const permissionGranted = input.locationPermissionGranted === true;
  const hasValidCoords =
    permissionGranted &&
    typeof input.farmerLat === 'number' &&
    typeof input.farmerLng === 'number' &&
    Number.isFinite(input.farmerLat) &&
    Number.isFinite(input.farmerLng);

  const routing = resolveProviderRouting(input.providerId);
  const resolvedProviderPhone = clampStr(
    input.providerPhone || routing.defaultPhone || '',
    BLUEPRINT_LIMITS.PHONE_MAX,
  );
  const deadline = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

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

  try {
    const actorUser = await getUserRecordByUid(actor.uid);
    if (actorUser && actorUser.role !== 'farmer' && !actor.isAdmin) {
      throw new Error('Forbidden: Only Farmer accounts can submit booking requests.');
    }
    if (routing.canonicalProviderId === actor.uid && !actor.isAdmin) {
      throw new Error('Forbidden: You cannot book your own service listing.');
    }

    return await withDbRetry((database) =>
      database.transaction(async (tx) => {
      let finalProviderPhone = resolvedProviderPhone;
      if (!finalProviderPhone) {
        const cleanSvcId = sanitizeId(input.serviceId);
        const [svcRow] = await tx
          .select({ providerPhone: services.providerPhone })
          .from(services)
          .where(eq(services.id, cleanSvcId))
          .limit(1);
        if (svcRow?.providerPhone) {
          finalProviderPhone = clampStr(svcRow.providerPhone, BLUEPRINT_LIMITS.PHONE_MAX);
        } else {
          const [provUser] = await tx
            .select({ providerPhone: users.providerPhone, phone: users.phone })
            .from(users)
            .where(eq(users.uid, routing.canonicalProviderId))
            .limit(1);
          finalProviderPhone = clampStr(
            provUser?.providerPhone || provUser?.phone || '',
            BLUEPRINT_LIMITS.PHONE_MAX,
          );
        }
      }

      const [inserted] = await tx
        .insert(bookings)
        .values({
          id: bookingId,
          serviceId: sanitizeId(input.serviceId),
          serviceTitle: clampStr(input.serviceTitle, BLUEPRINT_LIMITS.SERVICE_TITLE_MAX),
          categoryName: clampStr(input.categoryName, BLUEPRINT_LIMITS.CATEGORY_NAME_MAX),
          serviceType: clampStr(input.serviceType || 'other', 32),
          serviceDetails: cleanDetails ?? null,
          equipmentDetails: clampStr(input.equipmentDetails || '', BLUEPRINT_LIMITS.EQUIPMENT_MAX),
          farmerId: actor.uid,
          farmerName: clampStr(input.farmerName || 'Farmer', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          farmerPhone: clampStr(input.farmerPhone || actor.phone || 'Not provided', BLUEPRINT_LIMITS.PHONE_MAX),
          farmerLat: hasValidCoords ? input.farmerLat : null,
          farmerLng: hasValidCoords ? input.farmerLng : null,
          locationPermissionGranted: permissionGranted,
          providerId: routing.canonicalProviderId,
          rawProviderId: routing.rawProviderId,
          providerName: clampStr(input.providerName || 'Service Provider', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX),
          providerPhone: finalProviderPhone,
          providerPhotoUrl: '',
          scheduledDate: clampStr(input.scheduledDate, 20),
          scheduledTime: clampStr(input.scheduledTime, 30),
          serviceLocation: clampStr(input.serviceLocation, 200),
          quantity,
          priceUnit: clampStr(input.priceUnit || 'hour', 20),
          unitPrice,
          totalAmount,
          paymentStatus,
          paymentRef,
          status: 'pending',
          rejectionReason: '',
          notes: clampStr(input.notes || '', BLUEPRINT_LIMITS.NOTES_MAX),
          hasReview: false,
          responseDeadlineAt: deadline,
        })
        .returning();

      const provNotifId = makeServerId('ntf');
      const [provNotifRow] = await tx
        .insert(notifications)
        .values({
          id: provNotifId,
          recipientId: routing.canonicalProviderId,
          senderId: actor.uid,
          bookingId: inserted.id,
          title: clampStr(
            `New Request — ${inserted.categoryName}`,
            BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX,
          ),
          message: clampStr(
            `${inserted.farmerName} requested ${inserted.serviceTitle} (${detailSnippet || `${quantity} ${inserted.priceUnit}`}) for ${inserted.scheduledDate} at ${inserted.scheduledTime}.`,
            BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX,
          ),
          type: 'booking_request',
          isRead: false,
        })
        .returning();

      let farmerNotifRow: typeof notifications.$inferSelect | null = null;
      if (actor.uid !== routing.canonicalProviderId) {
        const farmerNotifId = makeServerId('ntf');
        const [createdFarmerNotif] = await tx
          .insert(notifications)
          .values({
            id: farmerNotifId,
            recipientId: actor.uid,
            senderId: actor.uid,
            bookingId: inserted.id,
            title: clampStr(
              `Booking Submitted — ${inserted.serviceTitle}`,
              BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX,
            ),
            message: clampStr(
              `Request sent to ${inserted.providerName} for ${inserted.scheduledDate} (${inserted.scheduledTime}).`,
              BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX,
            ),
            type: 'booking_request',
            isRead: false,
          })
          .returning();
        farmerNotifRow = createdFarmerNotif;
      }

      return {
        booking: mapRowToBooking(inserted),
        providerNotification: mapRowToNotification(provNotifRow),
        farmerNotification: farmerNotifRow ? mapRowToNotification(farmerNotifRow) : null,
        rawProviderId: routing.rawProviderId,
      };
    }));
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('Forbidden:') ||
        error.message.startsWith('NotFound:') ||
        error.message.startsWith('Conflict:') ||
        error.message.startsWith('BadRequest:'))
    ) {
      throw error;
    }
    logDbError('Failed to create booking in database', error);
    throw new Error('Failed to create booking. Please try again later.', { cause: error });
  }
}

export async function updateBookingStatusInDb(params: {
  actor: AuthActor;
  bookingId: string;
  nextStatus: BookingStatus;
  rejectionReason?: string;
  providerPhone?: string;
  providerPhotoUrl?: string;
}): Promise<{
  booking: Booking;
  notification: AppNotification;
  rawProviderId: string;
}> {
  const { actor, bookingId, nextStatus, rejectionReason, providerPhone, providerPhotoUrl } = params;
  const cleanId = sanitizeId(bookingId);

  try {
    return await withDbRetry((database) =>
      database.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(bookings)
        .where(eq(bookings.id, cleanId))
        .limit(1);

      if (existingRows.length === 0) {
        throw new Error('NotFound: Booking no longer exists.');
      }

      const row = existingRows[0];
      const mapped = mapRowToBooking(row);
      const isFarmerOwner = row.farmerId === actor.uid;
      const isProviderOwner = canActorAccessProviderBooking(actor, {
        ...mapped,
        rawProviderId: row.rawProviderId,
      });

      if (!actor.isAdmin) {
        if (nextStatus === 'cancelled') {
          if (!isFarmerOwner && !isProviderOwner) {
            throw new Error('Forbidden: Only the booking farmer or provider can cancel.');
          }
          if (!['pending', 'accepted'].includes(row.status)) {
            throw new Error(`Conflict: This booking is already ${row.status}.`);
          }
        } else if (nextStatus === 'accepted' || nextStatus === 'rejected') {
          if (!isProviderOwner) {
            throw new Error('Forbidden: Only the assigned service provider can accept or reject.');
          }
          if (row.status !== 'pending') {
            throw new Error(`Conflict: This booking was already ${row.status}.`);
          }
        } else if (nextStatus === 'active') {
          if (!isProviderOwner) {
            throw new Error('Forbidden: Only the assigned service provider can start the service.');
          }
          if (row.status !== 'accepted') {
            throw new Error(`Conflict: Booking must be accepted before starting (currently ${row.status}).`);
          }
        } else if (nextStatus === 'completed') {
          if (!isProviderOwner) {
            throw new Error('Forbidden: Only the assigned service provider can complete the service.');
          }
          if (!['accepted', 'active'].includes(row.status)) {
            throw new Error(`Conflict: Booking must be accepted or active before completion (currently ${row.status}).`);
          }
        } else {
          throw new Error('BadRequest: Unsupported booking status transition.');
        }
      }

      const nextPaymentStatus: PaymentStatus =
        (nextStatus === 'cancelled' || nextStatus === 'rejected') && row.paymentStatus === 'paid_test'
          ? 'refunded'
          : (row.paymentStatus as PaymentStatus);

      const updateFields: Partial<typeof bookings.$inferInsert> = {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        updatedAt: new Date(),
      };

      if (nextStatus === 'accepted') {
        if (providerPhone?.trim()) {
          updateFields.providerPhone = clampStr(providerPhone, BLUEPRINT_LIMITS.PHONE_MAX);
        }
        if (providerPhotoUrl?.trim()) {
          updateFields.providerPhotoUrl = clampStr(providerPhotoUrl, BLUEPRINT_LIMITS.PHOTO_URL_MAX);
        }
      }

      if (nextStatus === 'rejected' && rejectionReason !== undefined) {
        updateFields.rejectionReason = clampStr(rejectionReason, BLUEPRINT_LIMITS.REJECTION_REASON_MAX);
      }

      const [updated] = await tx
        .update(bookings)
        .set(updateFields)
        .where(and(eq(bookings.id, cleanId), eq(bookings.status, row.status)))
        .returning();

      if (!updated) {
        throw new Error('Conflict: Booking status was modified concurrently. Please refresh.');
      }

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
        accepted: `Booking Accepted — ${updated.serviceTitle}`,
        rejected: `Booking Declined — ${updated.serviceTitle}`,
        active: `Service Started — ${updated.serviceTitle}`,
        completed: `Service Completed — ${updated.serviceTitle}`,
        cancelled: `Booking Cancelled — ${updated.serviceTitle}`,
      };

      const recipientId = isFarmerOwner && nextStatus === 'cancelled' ? updated.providerId : updated.farmerId;
      const cleanReason = clampStr(rejectionReason ?? '', BLUEPRINT_LIMITS.REJECTION_REASON_MAX);
      const msgText =
        nextStatus === 'rejected' && cleanReason
          ? `${statusText[nextStatus]}. Reason: ${cleanReason}`
          : nextPaymentStatus === 'refunded'
            ? `${statusText[nextStatus]}. Payment refund initiated (${updated.paymentRef}).`
            : `${statusText[nextStatus]} scheduled for ${updated.scheduledDate}.`;

      const [notifRow] = await tx
        .insert(notifications)
        .values({
          id: makeServerId('ntf'),
          recipientId,
          senderId: actor.uid,
          bookingId: updated.id,
          title: clampStr(statusText[nextStatus], BLUEPRINT_LIMITS.NOTIFICATION_TITLE_MAX),
          message: clampStr(msgText, BLUEPRINT_LIMITS.NOTIFICATION_MSG_MAX),
          type: notifTypeMap[nextStatus],
          isRead: false,
        })
        .returning();

      return {
        booking: mapRowToBooking(updated),
        notification: mapRowToNotification(notifRow),
        rawProviderId: updated.rawProviderId,
      };
    }));
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('NotFound:') ||
        error.message.startsWith('Forbidden:') ||
        error.message.startsWith('Conflict:') ||
        error.message.startsWith('BadRequest:'))
    ) {
      throw error;
    }
    logDbError('Failed to update booking status in database', error);
    throw new Error('Failed to update booking status. Please try again later.', { cause: error });
  }
}

export async function markBookingReviewedInDb(
  actor: AuthActor,
  bookingId: string,
): Promise<{ booking: Booking; rawProviderId: string }> {
  const cleanId = sanitizeId(bookingId);
  try {
    const existingRows = await withDbRetry((database) =>
      database.select().from(bookings).where(eq(bookings.id, cleanId)).limit(1),
    );
    if (existingRows.length === 0) {
      throw new Error('NotFound: Booking does not exist.');
    }
    const row = existingRows[0];
    if (row.farmerId !== actor.uid && !actor.isAdmin) {
      throw new Error('Forbidden: Only the booking farmer can mark it reviewed.');
    }
    const [updated] = await withDbRetry((database) =>
      database
        .update(bookings)
        .set({ hasReview: true, updatedAt: new Date() })
        .where(eq(bookings.id, cleanId))
        .returning(),
    );

    return {
      booking: mapRowToBooking(updated),
      rawProviderId: updated.rawProviderId,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('NotFound:') || error.message.startsWith('Forbidden:'))
    ) {
      throw error;
    }
    logDbError('Failed to mark booking reviewed', error);
    throw new Error('Failed to update review state.', { cause: error });
  }
}

export async function markNotificationReadInDb(actor: AuthActor, notificationId: string): Promise<void> {
  const cleanId = sanitizeId(notificationId);
  const { uidMatches } = getActorProviderAliases(actor);
  try {
    await withDbRetry((database) =>
      database
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, cleanId), inArray(notifications.recipientId, uidMatches))),
    );
  } catch (error) {
    logDbError('Failed to mark notification read', error);
    throw new Error('Failed to update notification.', { cause: error });
  }
}

export async function clearActorBookingsInDb(actor: AuthActor): Promise<void> {
  const { uidMatches, rawMatches } = getActorProviderAliases(actor);
  try {
    await withDbRetry((database) =>
      database.transaction(async (tx) => {
        await tx
          .delete(bookings)
          .where(
            or(
              eq(bookings.farmerId, actor.uid),
              inArray(bookings.providerId, uidMatches),
              inArray(bookings.rawProviderId, rawMatches),
            ),
          );
        await tx.delete(notifications).where(inArray(notifications.recipientId, uidMatches));
      }),
    );
  } catch (error) {
    logDbError('Failed to clear bookings in database', error);
    throw new Error('Failed to clear bookings.', { cause: error });
  }
}
