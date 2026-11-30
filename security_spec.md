# Security Specification — MA BUILDING

## 1. Data Invariants
1. **No Private Download URLs in Public Products**: `products/{productId}` contains only public catalog fields. Protected ZIP download URLs and storage paths live strictly in `productAssets/{productId}`, readable only by admins or verified users holding an active `downloadPermissions/{uid}_{productId}` document (`enabled == true`).
2. **Split PII Strategy**: Non-sensitive account data lives in `users/{userId}`. Sensitive PII (`email`, `phone`, `city`, `country`) lives in `users/{userId}/private/profile` and is readable/writable strictly by `isOwner(userId)` or `isAdmin()`.
3. **No Self-Assigned Admin or Paid Status**: Customers cannot write to `admins/{uid}` or `downloadPermissions/{id}`. When customers create an `orders/{orderId}` document, `userId` must equal `request.auth.uid`, `paymentMode` must be `'test_mode'`, `paymentStatus` must be `'pending_test'`, and `orderStatus` must be `'pending'`. Customers cannot mark orders as `'paid'` or `'completed'`.
4. **Strict Immutability & Server Timestamps**: `createdAt` and `userId` are immutable after creation. All `createdAt` and `updatedAt` fields must match `request.time`.
5. **Verified Email Requirement**: Standard authenticated customer writes require `request.auth.token.email_verified == true`. Bootstrapped admin check verifies both `request.auth.token.email == 'mhmdahmdnsrabrahym2@gmail.com'` and `request.auth.token.email_verified == true`, or existence of `admins/{request.auth.uid}`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on User Create**: Creating `/users/u1` with an extra `isAdmin: true` or `role: "admin"` field.
2. **Unverified Email Write**: Creating `/orders/o1` while `request.auth.token.email_verified == false`.
3. **Fake Paid Order Creation**: Creating `/orders/o1` as a customer with `paymentStatus: "paid"` or `orderStatus: "completed"`.
4. **Identity Spoofing on Order**: Creating `/orders/o1` with `userId: "someone_else"` when `request.auth.uid == "u1"`.
5. **Cross-User Order List Scraping**: Running a `list` query on `/orders` without filtering `userId == request.auth.uid` as a non-admin.
6. **Direct Download Asset Theft**: Reading `/productAssets/prod1` as an authenticated customer who has no `/downloadPermissions/{uid}_prod1` document (or where `enabled == false`).
7. **Self-Granting Download Permission**: Writing `/downloadPermissions/u1_prod1` as customer `u1` with `enabled: true`.
8. **Unpublished Product Read**: Reading `/products/draft1` where `published == false` as a guest or non-admin customer.
9. **ID Poisoning / Denial of Wallet**: Creating `/products/<200-char-invalid-id!@#>` or injecting a 100KB `nameEn` string.
10. **PII Blanket Read**: Reading `/users/u2/private/profile` while signed in as `u1` (non-admin).
11. **Timestamp Forgery**: Creating `/orders/o1` with a backdated `createdAt` timestamp instead of `request.time`.
12. **Terminal State Tampering**: Customer updating `/orders/o1` to change `totalEgp` or `paymentStatus` after creation.
