# Security Specification (`firestore.rules`)

## Data Invariants
1. **Default Deny**: All unmatched Firestore paths are strictly denied for both reads and writes.
2. **Owner-Only Access**: A `/users/{userId}` document can only be read (`get`), created, updated, or deleted by the authenticated user whose `request.auth.uid == userId`. Collection listing (`list`) is disabled (`if false`) to prevent scraping or enumeration.
3. **Verified Identity**: Writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **Schema & Bounds Integrity**:
   - `uid` is immutable after creation and must match `request.auth.uid`.
   - `displayName` must be a string with length 1–60.
   - `photoUrl` (if present) must be a string with length <= 512.
   - `themeId`, `searchEngineId`, and `searchBehavior` are strictly constrained to allowlisted enum values.
   - `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time`.
   - Extra shadow keys are rejected on both creation (`hasOnly`) and updates (`affectedKeys().hasOnly(...)`).

## Dirty Dozen Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated `get` on `/users/user123`.
2. Authenticated `get` on `/users/otherUser456` (cross-user read).
3. Authenticated `list` query on `/users`.
4. Create `/users/user123` with `uid: "otherUser456"` (UID spoofing).
5. Create `/users/user123` with `email_verified: false` in auth token.
6. Create `/users/user123` with extra ghost field `isAdmin: true`.
7. Create `/users/user123` with oversized `displayName` (> 60 chars).
8. Create `/users/user123` with invalid `themeId: "hacker-theme"`.
9. Create `/users/user123` with backdated client `createdAt` instead of `request.time`.
10. Update `/users/user123` attempting to mutate `uid` or `createdAt`.
11. Update `/users/user123` with extra ghost key `role: "admin"`.
12. Create or get `/users/invalid..id` violating `^[a-zA-Z0-9_\-]+$` or exceeding 128 chars.
