# Articulate Art — Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any unmatched Firestore path is explicitly denied (`allow read, write: if false`).
2. **Product Catalog Visibility & Integrity**: Active products (`active == true`) are publicly readable; inactive products are visible only to verified Admins. Only Admins may create, edit, or delete products, except for bounded atomic stock decrements during checkout (`stock >= 0 && stock <= existing().stock`).
3. **Order & Custom Request PII Isolation**: `orders` and `customRequests` contain customer PII (`customerEmail`, `customerPhone`, `deliveryAddress`). Public guests can create valid orders/requests with initial states (`Pending`/`Paid` or `New`) and server timestamps (`request.time`), while `get`, `list`, `update`, and `delete` are strictly restricted to verified Admins.
4. **Role Escalation Prevention**: `users/{userId}` can only be created or modified by verified Admins; self-assignment of `role: 'admin'` is forbidden.
5. **Temporal & Structural Enforcement**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string enforces `.size()` bounds, and timestamps enforce `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Ghost Field Shadow Write on Order**: Submitting `{ ..., isFreeOrder: true }` to `/orders/{id}` -> Rejected by `keys().hasOnly(...)`.
2. **Self-Assigned Admin Role**: Signed-in non-admin writing `{ email: "attacker@test.com", role: "admin" }` to `/users/{uid}` -> Rejected by `isAdmin()`.
3. **Unverified Admin Email Spoof**: Token with `email: "emmanuelalidu08@gmail.com"` and `email_verified: false` -> Rejected by `request.auth.token.email_verified == true`.
4. **Order PII Scraping (`list`)**: Unauthenticated or non-admin user querying `/orders` -> Rejected by `allow get, list: if isAdmin()`.
5. **Custom Request PII Scraping (`get`)**: Non-admin fetching `/customRequests/req-1` -> Rejected by `allow get, list: if isAdmin()`.
6. **Negative Stock / Stock Inflation Hack**: Checkout update attempting `stock: 9999` on `/products/{id}` -> Rejected by `incoming().stock <= existing().stock && incoming().stock >= 0`.
7. **Status Shortcutting on Custom Request**: Creating a custom request with `status: "Delivered"` -> Rejected by `incoming().status == 'New'`.
8. **Invalid Document ID Poisoning**: Creating `/orders/../../etc/passwd` or 500-char ID -> Rejected by `isValidId(orderId)`.
9. **Oversized String DoS**: Creating `/newsletterSubscribers/{id}` with 10,000-character email -> Rejected by `size() <= 160`.
10. **Forged Timestamp**: Creating `/orders/{id}` with client backdated `createdAt` -> Rejected by `incoming().createdAt == request.time`.
11. **Unauthorized Settings Tampering**: Non-admin updating `payOnDeliveryEnabled` or `deliveryFees` in `/settings/store` -> Rejected by `isAdmin()`.
12. **Inactive Product Listing Leak**: Unauthenticated user listing products without `active == true` constraint -> Rejected by `allow list: if resource.data.active == true || isAdmin()`.
