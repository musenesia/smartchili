# SmartChilli Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Verified Identity**: No unauthenticated or unverified (`email_verified != true`) request may read or write any document.
2. **No Self-Assigned Privileges**: A standard user creating their `/users/{userId}` document can only initialize `role: "farmer"`. Only the bootstrapped admin (`miothemes@gmail.com`, verified) may initialize with `role: "admin"`, and only verified admins may update another user's `role`.
3. **PII Isolation**: `/users/{userId}` documents (containing `email`) are readable only by the owning user (`uid == userId`) or a verified admin (`isAdmin()`). `allow list` never uses `get()` or `exists()` and restricts rows to `resource.data.uid == request.auth.uid` or the bootstrapped admin.
4. **Role-Gated Farm Mutations**: Users with `role == "viewer"` are strictly read-only and blocked from creating, updating, or deleting `/plantingRecords` or `/fertilizerApplications`.
5. **Relational Integrity (Master Gate)**: Every `/fertilizerApplications/{applicationId}` write must reference an existing `/plantingRecords/{recordId}` belonging to the same `ownerUid` (or be performed by an admin/agronomist).
6. **Immutable Ownership & Temporal Integrity**: `ownerUid`, `uid`, `email`, and `createdAt` are immutable after creation; `createdAt` (create) and `updatedAt` (create/update) must equal `request.time`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unverified Admin Email Spoof**: Token `{ email: "miothemes@gmail.com", email_verified: false }` trying to read `/users` -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Registration**: New user `u1` creates `/users/u1` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
3. **Privilege Escalation Update**: Existing farmer `u1` updates `/users/u1` adding `role: "admin"` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly` blocks `role`).
4. **Ghost Field / Shadow Update**: User `u1` creates `/plantingRecords/rec1` with extra key `{ isVerified: true }` -> `PERMISSION_DENIED` (`keys().hasOnly` rejects).
5. **ID Poisoning**: User `u1` creates `/plantingRecords/${"a".repeat(200)}` or `/plantingRecords/bad$id` -> `PERMISSION_DENIED` (`isValidId`).
6. **Viewer Write Bypass**: User with `role: "viewer"` attempts to create `/plantingRecords/rec2` -> `PERMISSION_DENIED` (`!isViewer()`).
7. **Cross-Tenant Ownership Spoof**: User `u1` creates `/plantingRecords/rec3` with `{ ownerUid: "u2" }` -> `PERMISSION_DENIED`.
8. **Orphaned Fertilizer Write**: User `u1` creates `/fertilizerApplications/f1` pointing to nonexistent `recordId: "missing-block"` -> `PERMISSION_DENIED` (`exists(...)`).
9. **Client-Forged Timestamp**: User `u1` creates `/plantingRecords/rec4` with `createdAt: "2020-01-01T00:00:00Z"` instead of server timestamp -> `PERMISSION_DENIED`.
10. **PII Cross-User Read**: Farmer `u1` calls `get(/users/u2)` or `list(/users)` -> `PERMISSION_DENIED`.
11. **Oversized String DoW Attack**: User `u1` updates `/plantingRecords/rec1` with `blockName` of 5,000 characters -> `PERMISSION_DENIED`.
12. **Array Type Poisoning**: User `u1` writes `completedMilestones: [12345]` on `/plantingRecords/rec1` -> `PERMISSION_DENIED`.
