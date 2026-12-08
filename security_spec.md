# Security Specification & Payload-First Verification

## 1. Data Invariants
1. **User Isolation**: Every document in `users`, `preferences`, `subjects`, `tasks`, and `studySessions` belongs to a single verified `request.auth.uid`. Cross-user `get`, `list`, `create`, `update`, or `delete` is strictly denied.
2. **Master Gate on Subcollections**: `users/{userId}/preferences/{prefId}` requires the parent `/users/{userId}` document to exist and belong to `request.auth.uid`.
3. **Referential Integrity**: When creating or updating a `Task` with a non-empty `subjectId`, that `Subject` must exist and belong to `request.auth.uid`. Same for `StudySession` referencing `subjectId` or `taskId`.
4. **Immutable Ownership & Timestamps**: `ownerId` (or `uid`) and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on creation and every update.
5. **Strict Key & Size Bounds**: Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on creation, `affectedKeys().hasOnly(...)` on action-scoped updates, and strict `.size()` bounds on all strings and IDs (`isValidId`).
6. **Immutable Study Logs**: `studySessions` records are append-only (`allow update: if false`), preventing retroactive inflation of logged study minutes.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Task Create)**: `{ ownerId: "victim-uid", title: "Hack", ... }` -> `PERMISSION_DENIED` (ownerId != request.auth.uid).
2. **Unverified Email Write**: Authenticated token with `email_verified: false` creating a `Task` -> `PERMISSION_DENIED`.
3. **Shadow Ghost Field Injection (Task Create)**: `{ ...validTask, isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects unknown key).
4. **Shadow Update Injection (Task Update)**: Updating `title` plus `ownerId: "other-uid"` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(...)` and `ownerId` immutability).
5. **Client Timestamp Forgery (Task Create)**: `{ ...validTask, createdAt: Timestamp(2020-01-01) }` -> `PERMISSION_DENIED` (`createdAt != request.time`).
6. **ID Poisoning (1.5KB Document ID)**: Creating `/tasks/<1500_char_id>` -> `PERMISSION_DENIED` (`isValidId` fails size <= 128 and regex).
7. **Value Poisoning (10KB Title)**: `{ ...validTask, title: "A".repeat(10000) }` -> `PERMISSION_DENIED` (`title.size() <= 140`).
8. **Malformed Due Date**: `{ ...validTask, dueDate: "next week" }` -> `PERMISSION_DENIED` (regex `^[0-9]{4}-[0-9]{2}-[0-9]{2}$`).
9. **Orphaned Foreign Subject Reference**: `{ ...validTask, subjectId: "someone-elses-subject-id" }` -> `PERMISSION_DENIED` (`get(subjects/...).data.ownerId != request.auth.uid`).
10. **Cross-User PII Read**: Reading `/users/other-uid` -> `PERMISSION_DENIED` (`userId != request.auth.uid`).
11. **Unfiltered Collection List Scraping**: Listing `/tasks` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED` (`allow list` requires `resource.data.ownerId == request.auth.uid`).
12. **Study Session Duration Tampering**: Updating `/studySessions/{id}` with `durationMinutes: 9999` -> `PERMISSION_DENIED` (`allow update: if false`).
