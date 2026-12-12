/**
 * Security Rules Verification Suite (Phase 0 TDD - Dirty Dozen Payloads)
 * Maps each adversarial payload from security_spec.md to the corresponding
 * rule invariant enforced in firestore.rules.
 */

export const dirtyDozenPayloads = [
  {
    name: '01_self_verify_provider',
    path: '/users/u1',
    operation: 'create',
    payload: { uid: 'u1', verificationStatus: 'verified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02_role_spoof_shadow_field_or_escalation',
    path: '/users/u1',
    operation: 'update',
    existingAllowedRoles: ['farmer'],
    payload: { isAdmin: true, role: 'provider' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03_pii_scraping',
    path: '/users/u1/private/info',
    operation: 'get',
    callerUid: 'u2',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04_admin_email_spoof_unverified',
    path: '/categories/c1',
    operation: 'create',
    auth: { uid: 'attacker', email: 'jahnavinaidu855@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05_service_hijack_provider_id',
    path: '/services/s1',
    operation: 'create',
    callerUid: 'u2',
    payload: { providerId: 'u1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06_service_shadow_field_override',
    path: '/services/s1',
    operation: 'update',
    callerUid: 'u1',
    payload: { isActive: true, ghostField: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07_orphan_booking_missing_service',
    path: '/bookings/b1',
    operation: 'create',
    callerUid: 'f1',
    payload: { serviceId: 'non_existent_service', farmerId: 'f1', status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08_skip_booking_state_on_create',
    path: '/bookings/b1',
    operation: 'create',
    callerUid: 'f1',
    payload: { serviceId: 's1', farmerId: 'f1', status: 'completed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09_unrelated_provider_accept_or_double_accept',
    path: '/bookings/b1',
    operation: 'update',
    callerUid: 'p2',
    payload: { status: 'accepted' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10_terminal_state_resurrection',
    path: '/bookings/b1',
    operation: 'update',
    callerUid: 'f1',
    existingStatus: 'cancelled',
    payload: { status: 'pending' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11_premature_or_non_atomic_review',
    path: '/reviews/b1',
    operation: 'create',
    callerUid: 'f1',
    existingBookingStatus: 'pending',
    payload: { bookingId: 'b1', rating: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12_notification_cross_read_or_pre_read',
    path: '/notifications/n1',
    operation: 'create',
    callerUid: 'u2',
    payload: { recipientId: 'u1', isRead: true },
    expected: 'PERMISSION_DENIED',
  },
] as const;
