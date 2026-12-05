# Local-first sync design (feature-flagged)

Status: **partial implementation**. Build behind `VITE_LOCAL_FIRST`. The old
path (`offlineCapableFetch` + IndexedDB `sync-queue` outbox + `POST /api/sync`)
must keep working when the flag is **off**. Flag off = rollback.

## Chosen merge model

**Last-writer-wins per field with hybrid logical clocks (HLC).** Not Yjs/
Automerge (document CRDT overkill) and not PowerSync/ElectricSQL (new sync
backend + infrastructure). Data is mostly per-(session, student) attendance
status, rosters, and class metadata.

### Hybrid logical clock
`hlc = { wallMs, counter, deviceId }`. Compare `(wallMs, counter, deviceId)`
lexicographically; `advanceHlc(local, remote)` keeps clocks monotonic. `deviceId`
is a random id generated once per device (`localStorage`/IDB), **not** a secret.
**Identity (user id + role) comes from the server session, never the payload.**

### Op
```ts
{ opId, deviceId, hlc, entity: { type, id, classId?, sessionId?, studentId? }, kind, payload, createdAt, status, lastError? }
```
`kind`: `upsert` | `delete`(soft) | `add-tombstone` | `remove-tombstone` | `transition`.
`status`: `saved-on-device` | `syncing` | `synced` | `failed`. **Failed ops are
never deleted.** Retry requeues the same `opId`. 

### Merge rules (server-authoritative; `merge.ts`)
- **Attendance:** LWW by HLC on per-field basis; `instructor`/`admin` outranks
  `student` (privileged write wins regardless of arrival order); `finalized`
  sessions reject non-privileged edits; server validates role, ownership,
  enrollment, session status, schema; per-op rejection reasons.
- **Rosters:** add/remove **tombstones**; add + remove on same id resolved by
  HLC; no resurrection after delete.
- **Excuses:** **append-only** new records; server-validated status transitions
  (`PENDING→APPROVED|REJECTED`, no reverse); not LWW-edited; no delete.
- **Deletes:** soft delete (`deletedAt`); no resurrection; later op cannot
  clear `deletedAt` without privilege.
- **Out-of-order + duplicate `opId`:** idempotent; identical input order →
  identical state; durable `applied_ops(opId)`.

### Conflict example
Two devices edit `attendance(s,stu).status`. Highest HLC wins per field; if
both edit different fields, both apply. If a student and instructor edit the
same record, instructor wins. A second edit to a `finalized` session by a
non-privileged user is rejected (`SESSION_CLOSED`).

## Repository layer
`src/client/localfirst/repository.ts` over IndexedDB. **UI never touches
fetch/IndexedDB directly.** Stores: `entities`, `outbox`, `applied`, `meta`
(`cursor`, `lastSyncedAt`, `deviceId`). No credentials/tokens in IndexedDB.

## Server (authoritative)
- Verify signed expiring session; derive user+role server-side; role/ownership
  checks; no self-registration for instructor/admin.
- Validate op schema; store applied `opId` **durably** (`applied_ops`); return
  per-op `{ opId, status, reason? }`.
- **Incremental pull** by server `cursor`; per-role scope enforced server-side
  (student: own; instructor: own classes; admin: all).
- **Excuse photos out of sync:** Supabase Storage; separate retrying upload;
  sync only the reference URL. (Not implemented here.)

## Outbox migration
`importOldOutboxOnce()` reads legacy `sync-queue`, maps to ops, writes to
local-first `outbox`, sets `legacyImported`, **clears old store only after
server acknowledgment** of every imported op.

## Sync states (UI)
`saved-on-device` / `syncing` / `synced` / `failed` + `lastSyncedTime`.
Never call local-only data "saved" unqualified. Failed visible + retry.

## Service worker
Precache **app shell only**; do **not** cache PII API responses. Under
local-first, don't cache `/api` at all.

## Logout
Wipe local data: remove `attendease_user`/`attendease_token`, clear IDB
(`entities`,`outbox`,`applied`,`meta` + legacy `sync-queue`), `clearAppBadge`,
no PII in logs.

## Phase 0 (separate commits; minimal, not full Supabase Auth)
1. Signed expiring tokens (`AUTH_TOKEN_SECRET`); `requireAuth` middleware;
   **no self-registration instructor/admin**; (full Supabase Auth not wired —
   no `SUPABASE_SERVICE_ROLE_KEY`, no password hashing yet; see risks).
2. Server-side role/ownership checks (partial; not every route yet).
3. Server-only key `SUPABASE_SERVICE_ROLE_KEY` (fallback anon only for
   non-auth reads); never `VITE_*` server key. (Not applied remotely.)
4. RLS migration `supabase/migrations/*_enable_rls.sql` (not applied remotely;
   needs owner + service key + policy review). Demo logins + fake-login
   fallback stay flag-gated, default off, UI-only, never grant server access;
   demo accounts needing API must be real seeded users.
5. Tests (partial): merge/HLC unit tests; auth rejection tests (not all routes).

## Rollback
Set `VITE_LOCAL_FIRST=false` (rebuild). Old outbox/`/api/sync` untouched.
Phase 0 changes are independent commits; `AUTH_ENFORCE=false` can disable
`requireAuth` for emergency rollback (not recommended). 

## Remaining risks
- Full Supabase Auth + password verification not implemented (repo has no
  password hash; token is signed HMAC, not Supabase Auth).
- RLS migration written, **not applied** to remote; no `SUPABASE_SERVICE_ROLE_KEY`.
- Local-first repository/server sync not fully wired to replace `/api/sync`
  when `VITE_LOCAL_FIRST=true`; old path preserved.
- Excuse-photo Supabase Storage + retrying upload not implemented.
- Cursor/incremental pull server endpoint not added.
- Not all `/api` routes have fine-grained ownership checks.
- Content-Indexing/offline `sw` PII behavior unchanged for old path; not
  re-tested on devices.
