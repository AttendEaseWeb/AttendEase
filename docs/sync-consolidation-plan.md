# Sync consolidation plan — 2026-12-09 (ANALYSIS ONLY, no stack removed)

Status: **awaiting approval**. Neither stack is removed or rewritten by this plan.

## What exists today

### A. Legacy stack (DEFAULT — `VITE_LOCAL_FIRST` unset in `.env.example`)
- Writer: `offlineCapableFetch` (src/client/utils/sync.ts) queues allow-listed
  mutations (attendance manual/checkin, POST users/classes/sessions,
  PUT/DELETE classes, DELETE users) in IndexedDB `AttendEaseOfflineDB` with
  client UUID + sequence. Unsupported ops return honest 503.
- Replay: Background Sync (`sync-data`) and/or app online/focus flush →
  SW `processSyncQueue` (public/sw.js) → `POST /api/sync`
  (src/server/routes/sync.routes.ts). Per-op authZ + durable `applied_ops`
  dedupe (since PR #31 follow-up). SW records `failed`/`failed-permanent`
  + `lastError` on items; permanent items are excluded from auto-replay.
- Reads: SW network-first; only classes/sessions GETs cached; other GETs
  offline → 503 JSON → page error states. No local entity store.
- UI dependency: **all production UI today** (flag off). Sync status panel
  reads this queue merged with B.

### B. Local-first stack (flag-gated `VITE_LOCAL_FIRST=true`)
- Writer: `enqueueLocalFirst` (src/client/localfirst/sync.ts) → IndexedDB
  `attendease-localfirst` outbox (opId, deviceId, HLC, status machine) +
  `entities` store. `offlineCapableFetch` routes **all** mutations here when on.
- Replay: `syncLocalFirst()` → `POST /api/sync/v2` → `applyLocalFirstOp`
  (server/localfirst/applyOp.ts) with durable `applied_ops` dedupe, per-op
  results, 207 on partial failure. Pull: `GET /api/sync/v2/pull` cursor-based,
  per-role scoped, entities reconstructed from `applied_ops` payloads.
- Merge model documented in client merge.ts (per-field LWW by HLC,
  privileged writers outrank students, no resurrection) — but server does
  its own simpler thing (see D12).

## Defects / gaps per stack

| | A. Legacy | B. Local-first |
|---|---|---|
| Attendance offline | Works (all roles, per-op authZ) | Works, incl. forged/closed-session checks |
| Class/session/roster offline | Works via ClassService replay | **D12: marked `applied` without persisting** (applyOp.ts:95-99); only `applied_ops` payload exists; server-side lists via legacy GETs miss the rows |
| Conflict semantics | Arrival-order LWW (upserts) | merge.ts LWW exists client-side only; pull overwrites entities wholesale (`applyPulledChanges`, no HLC compare); server has no field merge |
| Reads offline | Cache classes/sessions only; friendly errors elsewhere | Pull-then-serve entities; never-pulled entity types return `[]` indistinguishable from empty |
| Excuses | Not queueable (honest 503) | Upsert/transition supported server-side |
| Failure surface | SW now writes status/lastError; panel lists items | Status machine + classification (retryable vs permanent) since Step 3 |
| IDB migration | v1 create-if-missing; legacy import into B exists (`importOldOutboxOnce`, clears only after ack) | v1 create-if-missing; `Repository.get` wrapper bug fixed 2026-12-09 |
| Test coverage | sw-queue vm tests (order/partial/401/permanent/install), sync.legacy + sync.legacy-authz (11 tests) | repository/sync/merge/connectivity/sync-queue-view client tests; server applyOp/appliedOps/v2pull (2 need live Supabase) |

## Recommendation: keep B (local-first) as the target; retire A last

Rationale: B is the only stack with durable op identity, a pull/cursor
model, per-op server validation, and a failure-classification story.
A's strengths (real ClassService persistence for class/session, simpler
mental model) should be ported into B's server applier, not kept as a
second production writer. Do **not** flip the flag until D12 is closed.

## Migration plan (phases, no flag flip until phase 2 gates pass)

**Phase 0 — now (done):** both queues visible in one Sync status screen;
legacy import path exists and only clears the old DB after server ack;
logout guard covers both queues.

**Phase 1 — close B's server gaps (no client change):**
1. `applyLocalFirstOp`: persist class/session/roster via ClassService with
   the same per-op authZ rules as legacy `/api/sync` (own-class instructor,
   admin-only user ops). Keep `applied_ops` recording.
2. Client pull merge: compare HLC before overwriting an entity that has a
   pending outbox op for the same entity (today: wholesale overwrite).
3. Gate: v2pull + applyOp tests green against a test Supabase project;
   parity test: create class via v2 offline→online, then legacy
   `GET /api/classes` returns it.

**Phase 2 — staged enablement:**
4. Ship build with `VITE_LOCAL_FIRST=true` for new installs/internal cohort.
   Existing installs keep legacy writer until updated (per-device env is
   build-time, so this is a staged rollout by build, not a runtime toggle).
5. On first B-enabled launch, `importLegacyOutboxOnce` already imports any
   legacy items; legacy DB is cleared only after ack (existing behavior).
   Legacy reader in the Sync status panel stays during this phase.

**Phase 3 — drain A:**
6. Server: keep `POST /api/sync` accepting legacy ops for **at least one
   full release** after the last A-writing build; log/count legacy syncs.
   Removal gate: zero legacy syncs for a full release cycle **and** no
   legacy queue items observed (panel count is client-local; server count
   of `/api/sync` calls is the observable proxy).
7. Remove A's writer from `offlineCapableFetch` (keep B path + legacy
   *reader/importer* one more release), then remove SW legacy replay,
   then delete the endpoint and `AttendEaseOfflineDB` store.

## Risks

- **Long-offline devices:** a device that never updates keeps writing to A
  forever; deleting `/api/sync` early strands its queue. Mitigation: phase-3
  gates above; minimum-support window (e.g. force-upgrade prompt) if one
  exists later. Never delete a client's legacy DB without ack (already true).
- **D12 parity:** B clients reconstruct class/session from `applied_ops`
  today; persisting server rows in phase 1 must produce identical shapes or
  pull reconstruction double-applies. Mitigation: parity test in gate 3.
- **Two appliers diverge:** until phase 3, authZ/logic fixes must land in
  both `sync.routes.ts` (A) and `applyOp.ts` (B) — as happened with the
  ownership-reassignment guard (REST + A; B rejects via forged checks for
  attendance but class ops in B currently don't persist at all).
- **Flag is build-time:** `VITE_LOCAL_FIRST` cannot be flipped per-user
  server-side; rollout is by build cohort. A runtime remote flag would be
  needed for gradual % rollout (out of scope here).

## Decision needed from owner

1. Approve B as target stack (vs. investing in A instead)?
2. Phase-3 drain window length (1 release proposed) and minimum supported
   app version for devices still on A?
