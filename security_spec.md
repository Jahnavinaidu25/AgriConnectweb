# AgriConnect Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & Role Integrity**: Users may only register as `farmer` or `provider`. They can never self-assign `admin` or set `verificationStatus: 'verified'` on their own profile.
2. **PII Isolation**: User email, phone number, and street address live strictly in `/users/{userId}/private/info` and are readable/writable only by `userId` or a verified Admin.
3. **Service Ownership & Integrity**: A service listing's `providerId` must equal `request.auth.uid` on creation and is immutable forever. `providerVerified` cannot be elevated to `true` by a non-admin unless the user's verified profile already carries `verificationStatus == 'verified'`.
4. **Booking Lifecycle & Consistency**: A booking must reference an existing active service (`exists(/services/{serviceId})`) whose `providerId` matches the booking's `providerId`. Initial status must be `'pending'` and `hasReview` must be `false`. Terminal statuses (`completed`, `cancelled`, `rejected`) cannot be mutated back to active states by non-admins.
5. **One Review Per Completed Booking**: Reviews use `reviewId == bookingId`, require the parent booking to belong to `request.auth.uid`, have `status == 'completed'`, `hasReview == false`, and atomically flip `hasReview` to `true` via `getAfter(...)`.
6. **Scoped Queries**: Every `allow list` rule enforces `resource.data` ownership/visibility directly on the server rather than trusting client-side filters.
7. **Server Timestamps**: All `createdAt` and `updatedAt` timestamps must match `request.time`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Verify Provider**: Creating `/users/u1` with `verificationStatus: "verified"`.
2. **Role Spoofing**: Updating `/users/u1` with an extra shadow field `isAdmin: true`.
3. **PII Scraping**: User `u2` reading `/users/u1/private/info`.
4. **Admin Email Spoof**: Request with `email: "jahnavinaidu855@gmail.com"` and `email_verified: false` writing `/categories/c1`.
5. **Service Hijack**: User `u2` creating `/services/s1` with `providerId: "u1"`.
6. **Listing Shadow Field**: Provider `u1` updating `/services/s1` with `isActive: true` after admin suspension or adding `ghostField: 1`.
7. **Orphan Booking**: Farmer `f1` creating `/bookings/b1` referencing non-existent `serviceId: "missing"`.
8. **Skip Booking State**: Farmer `f1` creating `/bookings/b1` with `status: "completed"`.
9. **Provider Steal Booking**: Unrelated provider `p2` accepting `/bookings/b1` owned by `p1`.
10. **Terminal State Resurrection**: Farmer `f1` changing `/bookings/b1` from `cancelled` back to `pending`.
11. **Duplicate / Premature Review**: Farmer `f1` creating `/reviews/b1` when booking `b1` is still `pending`, or without updating `b1.hasReview` atomically.
12. **Notification Flooding / Cross-Read**: User `u2` listing `/notifications` without `recipientId == "u2"` or creating a notification marked `isRead: true`.
