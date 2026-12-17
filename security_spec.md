# Cadence Security Specification

## 1. Data Invariants
1. **Identity Isolation (`users/{userId}`)**: A user profile contains PII (`email`) and studio preferences. Only the authenticated verified owner (`request.auth.uid == userId`) can read or write their profile. Blanket reads and collection `list` queries on `users` are forbidden.
2. **Workspace Ownership (`workspaces/{workspaceId}`)**: Custom workspaces belong strictly to `ownerId == request.auth.uid`. `ownerId` and `createdAt` are immutable once created. `voiceChannels` and `textChannels` lists are strictly bounded (`<= 20` items).
3. **Message Integrity (`messages/{messageId}`)**: Messages must have `authorId == request.auth.uid`, valid `channelId` and `workspaceId` IDs, bounded `content` (`<= 1000` chars), and server timestamps (`request.time`).
4. **Temporal & Schema Integrity**: Every create and update enforces strict `keys().hasAll(...)`, `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`, exact field types, size bounds, and `request.time` server timestamps.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Spoofed User Profile Create**: Create `/users/victim_uid` while signed in as `attacker_uid` -> `PERMISSION_DENIED`.
2. **Ghost Privilege Field**: Create `/users/attacker_uid` with extra `isAdmin: true` field -> `PERMISSION_DENIED` (`hasOnly` check).
3. **Unverified Email Token**: Write `/users/uid` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Client Timestamp Forgery**: Create `/users/uid` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
5. **Immutable UID Mutation**: Update `/users/uid` changing `uid` or `createdAt` -> `PERMISSION_DENIED`.
6. **Oversized Handle / ID Poisoning**: Create `/workspaces/{1500_char_id}` or `handle` of 100 chars -> `PERMISSION_DENIED`.
7. **Invalid Handle Pattern**: Create `/users/uid` with `handle: "Bad Handle!"` -> `PERMISSION_DENIED`.
8. **Blanket User List Scrape**: Query `collection(db, 'users')` -> `PERMISSION_DENIED`.
9. **Workspace Cross-Tenant Hijack**: Read or update `/workspaces/ws1` owned by `userA` while signed in as `userB` -> `PERMISSION_DENIED`.
10. **Unscoped Workspace List Query**: Query `collection(db, 'workspaces')` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
11. **Message Author Spoofing**: Create `/messages/m1` with `authorId: "other_user"` -> `PERMISSION_DENIED`.
12. **Message Payload Exhaustion**: Create `/messages/m1` with 5,000-character `content` -> `PERMISSION_DENIED`.
