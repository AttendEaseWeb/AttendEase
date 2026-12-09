# Offline / Sync Audit — 2026-12-09

Method: code audit + logic tests (`node --test` + tsx, `fake-indexeddb`, stubbed
`fetch`/`navigator`). No browser automation. Report written before fixes;
fix verification is appended at the end.

## Step 1 — Inventory

Two parallel stacks exist. Only one is active by default.

**A. Legacy (DEFAULT — `.env`/`.env.example` never set `VITE_LOCAL_FIRST`)**
- `src/client/utils/sync.ts` `offlineCapableFetch`: mutations while
  `!navigator.onLine` (or fetch throws) are queued in IndexedDB
  `AttendEaseOfflineDB` / `sync-queue` (v1) via `addToSyncQueue` — client
  UUID + monotonic `sequence`. Only allow-listed ops queue
  (`isSupportedOfflineOperation`, sync.ts:39): attendance manual/checkin,
  POST users/classes/sessions, PUT/DELETE classes, DELETE users. Others get
  an honest 503. Queued → HTTP 202 `{queued:true}`.
- Replay: Background Sync (`sync-data`) → SW `processSyncQueue` (public/sw.js:199)
  POSTs all ops to `/api/sync`, deletes acked `success|skipped|unsupported`,
  retains `error`. Server `src/server/routes/sync.routes.ts:104` is
  **ADMIN-only** (`requireAdmin`), in-memory idempotency Set (10k cap).

**B. Local-first (flag-gated, `VITE_LOCAL_FIRST=true`, flag.ts:2)**
- `src/client/localfirst/repository.ts`: IndexedDB `attendease-localfirst` v1,
  stores `entities|outbox|applied|meta`. Outbox op = client `opId` (UUID),
  `deviceId`, HLC, entity, kind, payload, `status: saved-on-device|syncing|synced|failed`.
- `syncLocalFirst()` (sync.ts:38) POSTs outbox to `/api/sync/v2`, acks only
  `applied|duplicate`, retains failures as `failed` + `lastError`, retryable
  via `retryFailed()`. Server `applyOp.ts` + durable `applied_ops` dedupe
  (`hasAppliedOp`/`markOp`, appliedOps.ts).

**Service worker** (`public/sw.js`, registered in utils/sync.ts:109):
- `CACHE_NAME = attendease-cache-v12` (manual bump), `skipWaiting()` on install,
  `clients.claim()` on activate, old `attendease-cache-*` deleted on activate.
- Precaches `CORE_ASSETS` incl. `/` + `/index.html` (start_url covered), then
  fetches `/` and precaches hashed `/assets/*` referenced by the shell.
- Fetch: `/api/*` GET network-first, cache only `classes|sessions` (and nothing
  when local-first), offline → cache or synthetic 503 JSON `X-Offline-Fallback`.
  Navigations network-first → cached page/index.html. Other same-origin GETs
  cache-first (runtime-cached). Non-GET API passed through.
- Legacy SW queue + Background Sync disabled when local-first (message flag).

**Manifest** (`public/manifest.json`): `start_url:"/"`, `scope:"/"`,
`display:standalone`, icons 192/512 `any` + `maskable`. `/` is precached ✓.

**Persistence ask:** `src/main.tsx:15` calls `requestPersistentStorage()`
(`navigator.storage.persist()`, persistentStorage.ts:15) ✓ (grant is browser-decided).

**Sync triggers:** Background Sync (Chrome/Android only; iOS Safari unsupported,
caught + warned sync.ts:119-128), `online` event (utils/sync.ts:134, App.tsx:186),
and immediately after enqueue. **No startup flush and no focus/visibility flush**
— on iOS (no Background Sync, no `online` event when already online) pending
items do not sync on app open. No polling.

**Connectivity indicator:** Navbar `SyncStatus` (SyncStatus.tsx) reflects the
*local-first* sync phase, not connectivity; initial phase is
`saved-on-device` (sync.ts:15) so it shows yellow CloudOff "Saved" even when
online with an empty queue, and in default legacy mode nothing ever updates it
(except the offline/failed banner, which keys off `navigator.onLine` only —
useOnlineStatus.ts). It has `aria-label="Sync status: …"` + text on ≥md;
mobile is icon-only visually. There is **no legacy-queue count anywhere**:
`getPendingSyncItems` has no UI caller.

**Missing / not implemented**
- No dedupe/coalescing when editing an already-queued item (either stack).
- No pending-count badge; no "N records synced" completion toast.
- No conflict UI; rejected ops retry forever with no discard path.
- Server v2 does not persist class/session/roster ops (`applyOp.ts:95-99`
  admits it; marked applied from `applied_ops` payload only).
- No DB migration framework beyond v1 create-if-missing (both DBs).
- No `QuotaExceededError` handling anywhere (grep: none).
- Lazy route chunks never visited online are not precached → offline visit to a
  new tab fails the chunk import (503 text) behind a Suspense spinner.

## Step 2/3 findings (defects, severity-ordered)

| # | Finding | Sev | Evidence |
|---|---------|-----|----------|
| D1 | Logout silently wipes pending queue (both DBs) — data loss, no warning | **critical** | AuthContext.tsx:136 `wipeLocalFirstOnLogout()` → sync.ts:147 + repository.ts:186 unconditional `wipe()`/`deleteDatabase` |
| D2 | Legacy replay is ADMIN-only: instructor/student offline attendance can never sync; items stuck forever, invisibly | **critical** (default mode) | sync.routes.ts:104 `requireAdmin` |
| D3 | Local-first flush order = IndexedDB key order (random UUID `opId`), not queue order | high | repository.ts:79 `getAll()` unsorted; sync.ts:43 no sort (legacy SW *does* sort by sequence, sw.js:201) |
| D4 | No startup/focus flush → iOS Safari pending items stuck until a new online event/enqueue | high | utils/sync.ts:134 only `online`; register fn seeds tokens, never syncs |
| D5 | 401 during local-first flush marks ops `failed` (not paused) and still stamps `lastSyncedAt` | high | sync.ts:57-69 no status check |
| D6 | Editing a queued attendance record creates a second queue entry (both stacks) | high | utils/sync addToSyncQueue always new UUID (sync.ts:77); enqueueLocalFirst always new opId (localfirst/sync.ts:124) |
| D7 | "Saved successfully" toasts on queued (202) responses; TakeAttendance ignores per-item failures | high | ManualCheckInModal.tsx:79 (`res.ok` incl. 202); TakeAttendanceModal.tsx:353-366 `Promise.all` unchecked |
| D8 | Legacy idempotency is an in-memory Set only — replay after server restart re-creates (users/classes) | high | sync.routes.ts:13 `processedSyncIds` |
| D9 | QuotaExceededError on queue write throws unhandled; mutation lost with generic error | medium | no handler; utils/sync.ts:195-211, 247 |
| D10 | SW activate cleanup misses `attendease-api-cache-v1` (filters exact `attendease-api-cache`) → stale classes/sessions cache forever | medium | sw.js:58-62 vs API_CACHE_NAME sw.js:5 |
| D11 | SyncStatus misleading in legacy mode + never shows pending count (see Inventory) | high (incorrect state) | SyncStatus.tsx + sync.ts:15 |
| D12 | Conflict rule exists in code (merge.ts LWW/privileged) but server v2 doesn't persist class/session/roster; pull overwrites entities wholesale; user never told of conflicts; rejected ops retry forever, no discard | medium | merge.ts:28-30, applyOp.ts:95, sync.ts applyPulledChanges:78 |
| D13 | Never-visited lazy tab offline = failed chunk behind spinner (no error boundary) | medium | App.tsx:28-31 lazy + Suspense fallback:149 |

Passes (verified by existing tests, 49 pass): repository enqueue/failed-retained/
retry/ack/wipe (repository.test.ts), applied_ops reconstruction (sync.test.ts),
merge LWW/dedupe/forged (merge.test.ts), server applyOp duplicate/forged/
session-closed (applyOp.test.ts), SW static guarantees (sw.test.ts),
`start_url` precached, `storage.persist()` requested, pages clear loading on
error (ClassesPage/DashboardPage error states, no infinite skeleton on HTTP
failure), unsupported offline ops honestly 503.

## Step 4 — Manual device checklist (run on a real phone; no automation)

Chrome DevTools: Network = Offline / Slow 3G; Application = Service Workers,
Cache Storage, IndexedDB (`attendease-localfirst`, `AttendEaseOfflineDB`).

1. Install PWA (Add to Home Screen), open online, visit Dashboard/Classes/
   Attendance/Directory. → App loads installed; DevTools shows SW active,
   `attendease-cache-*` containing `/` and assets.
2. Airplane mode, relaunch from home-screen icon. → Shell loads offline;
   previously viewed lists show data or a friendly offline message — no blank screen.
3. Offline, open a tab never opened online. → Friendly message/error state,
   not an infinite spinner or blank page. (Known gap D13 — record result.)
4. Offline, mark several students (Take Attendance + Manual Check-In). →
   Instant success feedback says *saved on device*; pending/sync indicator
   reflects a non-zero pending count; DevTools `sync-queue`/`outbox` grows.
5. Edit one of those marks offline again. → Still one queued intent per
   student (check IndexedDB row count for that student).
6. Fully close the PWA (swipe away / kill), reopen offline. → Queue intact
   in IndexedDB; pending indicator unchanged.
7. Airplane mode off **without touching the app**. → Queue flushes by itself;
   badges clear; toast/banner reports sync. Check server/another device:
   records present exactly once (no duplicates).
8. Repeat 4–7 with Slow 3G and toggling airplane mode rapidly mid-sync. →
   No stuck "syncing", no double submissions on the server.
9. Two devices: edit same attendance record on both, one offline; reconnect. →
   Documented rule applies (server: last-write-wins by arrival; instructor
   wins over student edits); loser is not silently duplicated. Record outcome.
10. Session expiry: sign in, go offline, wait/force token expiry (or revoke
    server-side), mark attendance, reconnect. → Prompted to sign in again;
    pending queue still present; after sign-in it resumes and clears.
11. Logout attempt with pending items. → Blocked with a clear message,
    queue intact (after fix D1); sign in as a *different* user → previous
    user's items are not sent under the new account.
12. Publish a new build (bump SW cache) with items pending, open updated app
    offline→online. → Update applies; queue still there and syncs.
13. Storage pressure (optional, DevTools): Application → Storage → quota;
    fill near quota, mark offline. → Graceful "storage full" message, no crash.
14. iOS Safari (if available): install to home screen, mark offline, close,
    reopen online/foreground app. → Sync triggers on open/focus (no
    Background Sync on iOS); items appear server-side exactly once.

## Step 5 — UX notes (code review)

- Offline banner exists with text + `aria-live` (OfflineBanner.tsx,
  SyncBanner). SyncStatus has aria-labels; mobile shows icon only visually.
- No toast when going offline (banner only), none on sync completion with a
  count, and queued mutations currently toast plain "successfully" (D7).

## Verification (post-fix)

New permanent tests: `src/client/localfirst/offline-queue.test.ts` (scenarios
1–8, 10, 11), `public/sw-queue.test.ts` (SW vm harness: order/partial/401/
cache cleanup), `src/server/routes/sync.legacy.test.ts` (instructor own-class,
per-op forbidden, replay dedupe). Pre-fix they failed 9/16, confirming D1–D8/D10.
Post-fix: **16/16 new pass; full suite 65 pass / 2 skipped (Supabase-env), tsc clean, vite build ok.**

Fixes applied (minimal, critical/high first):
- D1: logout blocked while either queue has pending items (Navbar toast +
  AuthContext guard + `wipeLocalFirstOnLogout` refuses and returns count).
- D2/D8: legacy `/api/sync` per-op authorization (admin/instructor-own-class/
  student-self-checkin; user create/delete admin-only) + durable `applied_ops`
  dedupe alongside the in-memory set.
- D3 (+new find): outbox flushed in HLC order; `Repository.get` now unwraps
  `{key,value}` meta rows — previously `deviceId`/`hlc`/`cursor` returned the
  wrapper, corrupting HLC (`wallMs: null`) from the second op onward.
- D4: flush on startup + window focus + visibilitychange (iOS fallback);
  legacy indicator fed via `noteLegacyPending`.
- D5: 401 pauses the local-first queue (items stay `saved-on-device`);
  `lastSyncedAt` only stamped on a clean flush.
- D6: queued upsert edits coalesce in place (same opId/sequence), both stacks.
- D7: queued responses toast "saved on device", per-item failures error.
- D9: queue-write failures (quota) return 507 with a "not saved" message.
- D10: SW activate cleanup now matches `attendease-api-cache*` prefix.

Not fixed (documented, medium): D12 conflict UX / v2 class-session-roster
persistence, D13 never-visited lazy chunk offline, no completion-count toast.
No new dependencies (fake-indexeddb was already present). No browser
automation used; checklist above still needs a real device.
