# AttendEase — status (evidence-based)

Honest snapshot. Every `done` has file evidence; nothing is marked done without it. `partial` = some evidence exists, a requirement is unmet or unverified. `not started` = no evidence in repo.

Branch `feat/local-first-sync`. `tsc` clean; `npm test` 28/28; `npm audit` 0.
Full `npm run build` not run on Termux (rolldown native binding); accepted
manual `vite` + `esbuild`; full build deferred to Render/CI (see `MANUAL_TEST.md`,
`docs/local-first-design.md` "Status: partial implementation").

---

## 1. Password verification via Supabase Auth

**partial**

`POST /api/auth/login` verifies a real password server-side with Supabase Auth for
admins and instructors. Student accounts are passwordless by product decision:
an LRN login returns a signed HMAC session without a password (documented
`shortcut:` in `auth.service.ts`).

- `src/server/services/auth.service.ts` `AuthService.login`:
  - `if (req.lrn) { getUserByStudentId; role === "STUDENT"; return createToken(user) }` (no secret)
  - staff: `if (!req.password) throw new HttpError(401, "Password is required");`
  - `if (!supabaseAuth) throw new HttpError(503, "Supabase Auth unavailable");`
  - `const { data, error } = await supabaseAuth.auth.signInWithPassword({ email, password: req.password });`
  - password sign-in uses a **separate client** (`supabaseAuth`); signing in on the data client attached that user's session to the service-role client and made every admin write fail with `permission denied for table users` (reads still passed via the admin RLS policy).
  - `if (error || !data?.session) throw new HttpError(401, "Invalid credentials");`
  - returns `data.session.access_token || createToken(user)`; `createToken` HMAC-SHA256, `expiresAt`, `issuedAt`, role from stored user (`src/server/services/auth.service.ts` `createToken`/`verifyToken`, `timingSafeEqual`, rejects legacy unsigned base64).
- `src/server/routes/auth.routes.ts` `authRouter.post("/login", ...)`.
- `POST /api/auth/register` (`src/server/routes/auth.routes.ts` + `AuthService.register`) uses `supabase.auth.admin.createUser({ email, password, email_confirm: true, ... })`, requires `password`, **STUDENT only** (`if (role !== "STUDENT") throw 403`; route `if (role !== "STUDENT") 403`; `ROLES.includes(role)` + `name/email/role` required). No self-registration for instructor/admin on this route.
- `src/server/db/supabase.ts` server key **`SUPABASE_SERVICE_ROLE_KEY` only**; no anon fallback; never `VITE_*`; `.env.example` documents `VITE_SUPABASE_ANON_KEY` (client) separately. Production `server.ts` refuses start without `SUPABASE_SERVICE_ROLE_KEY`.
- `src/server/middleware/auth.test.ts` `npm test`: `unauthenticated requests rejected`, `legacy unsigned base64 token rejected; forged signature rejected`, `signed expiring session accepted; role from server session not payload`, `expired token rejected`, `public routes exempt`, `cross-role denied`.
- `scripts/verify-supabase.ts` `signInWithPassword` + `applied_ops` read-back + `excuse-photos` upload/read-back (service key bool only, never prints secrets); `scripts/seed-demo-users.ts`.

**Closed (was partial):**
- `POST /api/users` admin-only. Students are created with name + LRN only (placeholder `@students.attendease.local` email, no Supabase Auth user); admin/instructor creation still uses `supabase.auth.admin.createUser` with email + password. `REGISTRATION_SECRET` removed.
- `SUPABASE_ANON_KEY` server fallback removed; production requires `SUPABASE_SERVICE_ROLE_KEY`.
- `render.yaml` `VITE_ENABLE_DEMO_LOGINS=false`, `VITE_ENABLE_FAKE_LOGIN_FALLBACK=false`; no `REGISTRATION_SECRET`; adds `SUPABASE_SERVICE_ROLE_KEY`. Demo API users real seeded; fake UI-only no server access. `AUTH_ENFORCE=false` ignored in production.
**Still partial:** no whole-suite demo-flags-off test; remote re-apply on Render.

---

## 2. RLS applied on all tables (list the policies)

**partial**

### Policies (from migrations)

**`CREATE POLICY` statements: none.** Policy list is **empty**; model is **default-deny + revoke**, backend `service_role` retains access (RLS bypass).

Migration `supabase/migrations/20261205000000_enable_rls.sql`:
```
alter table public.users enable row level security;
alter table public.class_sections enable row level security;
alter table public.class_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.excuses enable row level security;
revoke all on public.users from anon, authenticated;
revoke all on public.class_sections from anon, authenticated;
revoke all on public.class_sessions from anon, authenticated;
revoke all on public.attendance_records from anon, authenticated;
revoke all on public.excuses from anon, authenticated;
-- No permissive policies for anon/authenticated: default-deny.
-- Backend service_role retains access. Add scoped policies later once
-- users.id is mapped to auth.uid() and roles are verified server-side.
```
Migration `supabase/migrations/20261205010000_local_first_applied_ops.sql`:
```
create table if not exists public.applied_ops (...);
alter table public.applied_ops enable row level security;
revoke all on public.applied_ops from anon, authenticated;
```
No `CREATE POLICY` anywhere in `supabase/migrations/`.

### Live evidence gathered here
- Service-role `createClient(url, SUPABASE_SERVICE_ROLE_KEY)` reads rows; **anon** `createClient(url, SUPABASE_ANON_KEY||VITE_SUPABASE_ANON_KEY)` gets `count=err` (no rows exposed) on `users, class_sections, class_sessions, attendance_records, excuses, applied_ops`.
- `applied_ops` remote columns `op_id,user_id,entity_type,entity_id,applied_at,result,reason,class_id`.
- `scripts/verify-supabase.ts` reads applied_ops via the app's `supabase` (service key), never prints secrets.

**Not met / unverified (hence partial):**
- **Could not list live `pg_policies`.** PostgREST exposes `public`; `svc.from("pg_policies")` / `svc.from("pg_catalog.pg_policies")` → `Could not find the table ... in the schema cache`. No `pg_dump`/`psql`. Policy list above is **from migration SQL**, plus anon-deny evidence, not a live `pg_policies` dump.
- `20261205000000_enable_rls.sql` header says `-- NOT applied remotely. Requires owner + SUPABASE_SERVICE_ROLE_KEY...`. Could not independently re-confirm remote `pg_policies=[]` + `rls_enabled=true` in this session; prior project history records remote application (`attendease_enable_rls`, `applied_ops`, `excuse-photos`, `applied_ops_class_id`). Re-verify on Render/Supabase.
- RLS enabled on **listed** tables; could not enumerate **all** `public` tables to confirm no un-RLS table exists.
- **No scoped `anon`/`authenticated` policies.** "Least-privilege policies" per-role are enforced **in app code**, not as Postgres RLS policies. `users.id` not mapped to `auth.uid()`.
- `excuse-photos` is a Supabase Storage bucket, separate from RLS tables; `scripts/verify-supabase.ts` tests service-key upload/read-back; bucket privacy not re-listed live here.
- `AUTH_ENFORCE=false` disables `requireAuth` (emergency rollback); when set, `req.user` may be undefined — routes relying on `req.user` (`sync`, excuse photo, `applyLocalFirstOp` viewer) then break/fail-closed, but table access for other routes is open to any caller. Default is on.

---

## 3. Auth middleware + role/ownership check on EVERY /api route

**partial** (gaps closed; see remaining)

### Global auth
- `server.ts`: `app.use('/api', requireAuth, apiRouter);` then `/api` 404.
- `src/server/middleware/auth.ts` `requireAuth`: `PUBLIC_PATHS={/api/health,/api/auth/login,/api/auth/register}`; `OPTIONS`; `AUTH_ENFORCE==='false'` ignored in production; `Authorization: Bearer`; `verifyToken` HMAC signed expiring role-from-server; `supabase.auth.getUser` + `dbStore.getUserByEmail`/`app_metadata.role`; `req.user` **not payload**. `requireRole(...roles)` + `requireAdmin` **applied**. 
- `src/server/middleware/authorize.ts`: `isAdmin`,`isPrivileged`,`canManageClass`,`canReadClass`,`canManageClassById`,`canReadClassById`,`canManageSession`,`canReadSession`,`classOfSession`,`classById`,`isOwnClassInstructor`. 
- `src/server/routes/routeGuards.ts` `ROUTE_GUARDS`. `src/server/middleware/collectRoutes.ts` `collectRoutes(app)`.
- `src/server/middleware/auth-coverage.test.ts`: **every registered `/api` route has ROUTE_GUARDS; no stale; unauthenticated→401 on every non-public; `/api` requireAuth mounted.** `npm test`.
- `src/server/middleware/role-matrix.test.ts`: **role matrix x route** unauthenticated/student/other-student/instructor-own/instructor-other/admin. `npm test`.
- sync `applyLocalFirstOp` instructor **own-class** (`cls.instructorId===viewer.id`, excuse `canManageClassById`); `POST /api/sync/v2`. `applyOp.test`.
- legacy `POST /api/sync` **`requireAdmin`**. `sync.routes.ts`. `applyOp`... 

### Route table (see `src/server/routes/routeGuards.ts` for canonical)

| Route | Auth | Role/ownership |
|---|---|---|
| GET `/api/health` | public | none |
| POST `/api/auth/login` | public | students: LRN → HMAC; staff: `signInWithPassword` |
| POST `/api/auth/register` | public | **STUDENT only**; no instructor/admin self-reg; `supabase.auth.admin.createUser` |
| GET `/api/users` | requireAuth | **ADMIN** |
| POST `/api/users` | requireAuth | **ADMIN**; `supabase.auth.admin.createUser`; no `REGISTRATION_SECRET` |
| DELETE `/api/users/:id` | requireAuth | **ADMIN** |
| GET `/api/users/:id` | requireAuth | self or ADMIN |
| GET `/api/classes`,`/api/classes/:id` | requireAuth | enrolled / own-class instructor / admin |
| POST `/api/classes` | requireAuth | ADMIN or own instructor (`instructorId===req.user.id`) |
| PUT/DELETE `/api/classes/:id`, enroll, unenroll, students | requireAuth | ADMIN or own-class instructor; cannot reassign instructor |
| GET `/api/sessions`,`/api/sessions/:id` | requireAuth | enrolled / own-class instructor / admin |
| POST `/api/sessions` | requireAuth | ADMIN or own-class instructor |
| GET `/api/attendance`,`/stats` | requireAuth | student own; instructor own class; admin |
| POST `/api/attendance/checkin` | requireAuth | `studentId===req.user.id`; **enrolled**; req.user not payload |
| POST `/api/attendance/manual` | requireAuth | ADMIN or own-class instructor; target enrolled |
| POST `/api/attendance/justification` | requireAuth | own; req.user |
| POST `/api/attendance/justification/resolve` | requireAuth | ADMIN or own-class instructor |
| POST `/api/excuses/photo` | requireAuth | object `excuses/<req.user.id>/`; type; 5MB |
| GET `/api/excuses/photo` | requireAuth | own; **instructor own-class student**; admin; signed 300 |
| POST `/api/excuses` | requireAuth | `studentId` from req.user; students create own; enrolled |
| GET `/api/excuses/student/:id`,`/class/:id`,`/instructor/:id` | requireAuth | self / own-class instructor / admin scoped |
| PUT `/api/excuses/:id/status` | requireAuth | ADMIN or own-class instructor; PENDING→APPROVED/REJECTED; transition |
| GET `/api/sync/v2/pull` | requireAuth | student own; instructor own classes; admin all |
| POST `/api/sync/v2` | requireAuth | server session; instructor own classes; forged rejected; zod; applied_ops |
| POST `/api/sync` (legacy) | requireAuth | **ADMIN** |

**Not met (hence partial):** `AUTH_ENFORCE=false` ignored in prod but allowed non-prod; no scoped Postgres RLS policies; `getStats` class-scope minimal; `POST /api/excuses` instructor `studentId`...; photo `evidenceDataUrl` legacy; `requireRole` not on `GET`s (scope instead); full live browser matrix; `role-matrix` uses in-memory dbStore. `sync` v2 `applyLocalFirstOp` `priv`... `let`. 

## 4. Excuse photos via the bucket

**partial** (mostly `done`, one simplification)

- Bucket **`excuse-photos`**, **private** (no public URL; signed URLs), server key.
- `src/server/routes/excuse.routes.ts` `POST /api/excuses/photo`:
  - `supabase.storage.from("excuse-photos").upload(objectPath, buf, { contentType, upsert:false })`.
  - `dataUrl` `data:...;base64,`; content-type allow `image/jpeg|image/png|image/webp`; `MAX_BYTES=5*1024*1024` (413); empty reject; `objectPath=excuses/<req.user.id>/<uuid>.<ext>`; returns `{ reference }` only.
- `GET /api/excuses/photo`: `createSignedUrl(reference, 300)`; `reference.startsWith("excuses/")`; ownership `reference.split("/")[1]===ownerId` or `role==='ADMIN'||'INSTRUCTOR'`; **no public URL/PII**; `signedUrl` 5-min.
- `src/client/localfirst/excusePhoto.ts` `uploadExcusePhoto(dataUrl, attempts=3)`: separate retrying upload (`/api/excuses/photo`, Bearer `localStorage`, `attempts=3`, backoff `250*(i+1)`); returns `reference`; **photo bytes not in sync**; `ExcuseRequestModal` `evidenceRef=await uploadExcusePhoto(...)`.
- `src/client/localfirst/opSchema.ts` / sync excuse payload syncs **reference only**; `applyOp` excuse append-only; `applyLocalFirstOp` excuse has no photo handling.
- `scripts/verify-supabase.ts` `excuse-photos` service-key upload/read-back/cleanup + prints bucket bool; `supabase/migrations` + history `excuse-photos`.
- `public/sw.js` `isCacheableApi` no `/excuses/photo` cache; `localFirst` no PII API cache.

**Not met / simplified (hence partial):**
- `GET /api/excuses/photo` comment `instructor/admin may view in owned class (simplified)`; actual check is `priv` only (**any instructor can view any reference**), no instructor-own-class. Objective instructor own classes.
- `POST /api/excuses` (`/api/excuses`, not `/photo`) accepts `evidenceDataUrl` in body + `studentId` from payload; not the bucket path. Photo **upload** itself uses bucket; excuse `evidenceDataUrl` legacy.
- Bucket private/no-public + `excuse-photos` not re-listed live in this session; `scripts/verify-supabase.ts` is the check. **Signed excuse rendering in browser not verified** (`MANUAL_TEST`/needs-manual-check).
- Size/type/ownership enforced server-side; client `uploadExcusePhoto` uses raw `fetch` (not a UI component; not `offlineCapableFetch`); `attempts=3` retry; **not `fetch`-banned test scope**.

---

## 5. `VITE_LOCAL_FIRST` path: any direct fetch / IndexedDB left in components

**partial**

### Flag
- `src/client/localfirst/flag.ts` `isLocalFirstEnabled()` `import.meta.env.VITE_LOCAL_FIRST === "true"`. Old `offlineCapableFetch` + IndexedDB `sync-queue` + `POST /api/sync` stays when **off** (`docs/local-first-design.md` "Flag off = rollback"). `render.yaml`/`.env.example` **do not list `VITE_LOCAL_FIRST`** (not in `.env`, `.env.example`, `render.yaml`); default unset → **off**.
- `src/client/utils/sync.ts` `offlineCapableFetch`: `isLocalFirstEnabled()` + `isMutation` → `enqueueLocalFirst` + `202 X-Local-First`, **not** `/api/sync`; non-mutation local-first `pullLocalFirst()` + `listEntities(type)`; **falls through to network `fetch` if `type` undefined / not local**; legacy `navigator.onLine` + `addToSyncQueue` + `/api/sync` when **off**. `syncLocalFirst` `fetch('/api/sync/v2')`; `pullLocalFirst` `fetch('/api/sync/v2/pull?cursor=...')`. Service worker `SET_LOCAL_FIRST`, `if (localFirst) return` legacy SW sync, no PII API cache. `importLegacyOutboxOnce`. `wipeLocalFirstOnLogout`.
- Repository `src/client/localfirst/repository.ts` over IndexedDB; UI uses `localFirstRepository` / `offlineCapableFetch` / `uploadExcusePhoto`.

### Direct `fetch` / IndexedDB left in components
- **`src/client/components`: no `\bfetch(` and no `\bindexedDB\b`.** `src/server/...` not UI.
- **`src/client/features`: no raw `fetch(`; no `indexedDB`.** Components call `offlineCapableFetch` / `uploadExcusePhoto`.
- **`src/App.tsx:173` `await fetch(\`/api/health?t=${Date.now()}\`)`** — raw `fetch`, **not `offlineCapableFetch`**, not inside `src/client/components`, scans nothing; health-check not DB data; no PII. Objective "UI never touches fetch/IndexedDB directly" violated by this one call.
- **`src/client/localfirst/excusePhoto.ts` `uploadExcusePhoto` raw `fetch('/api/excuses/photo')`.** Separate retrying upload; not a component; not scanned by test. Objective says UI no fetch; photo is separate.
- **`src/client/localfirst/sync.ts` `syncLocalFirst`/`pullLocalFirst` raw `fetch('/api/sync/v2'`/`/api/sync/v2/pull')`.** Sync layer, not component; objective repository-only UI arguably holds for components.
- **`src/client/utils/sync.ts` legacy uses `indexedDB.open('AttendEaseOfflineDB')` + `addToSyncQueue` + `/api/sync`.** Not a component, but **IndexedDB outbox still exists and legacy `/api/sync` still runs when `VITE_LOCAL_FIRST` off.** Requirement preserves legacy when off; **not deleted.**
- `src/client/utils/persistentStorage.ts` IndexedDB offline queue under storage pressure.
- `src/client/context/AuthContext.tsx` `localStorage` token `attendease_token`; **not IndexedDB**; no credentials in IDB; `wipeLocalFirstOnLogout` + `indexedDB.deleteDatabase('AttendEaseOfflineDB')` on logout.
- Token read `localStorage.getItem('attendease_token')`. No PII/credentials in IndexedDB.

### Automated test
`src/client/localfirst/repository.test.ts` `no direct fetch / IndexedDB in UI components when local-first`:
- scans **only `src/client/components`** (recursive `.ts`/`.tsx`); `offlineCapableFetch(`/`uploadExcusePhoto(` allowed; asserts no `\bfetch(` / `\bindexedDB\b`.
- **does not scan `src/client/features`, `src/App.tsx`, `src/client/localfirst`, `src/client/utils`.** Passing test ≠ proof `VITE_LOCAL_FIRST` is sole DB/fetch path.

**Not met (hence partial):**
- `VITE_LOCAL_FIRST` **not proven as sole DB/fetch** when on; local-first reads only serve known `type`, else network; **applied_ops pulled but not applied to local entity store**; **legacy `sync-queue` + `/api/sync` + service worker remain** (when off, by requirement; when on, SW legacy `/api/sync` disabled but shell/API fallbacks remain). Browser airplane/two-device not verified.
- Direct `fetch` in `App.tsx` + `localfirst` sync + `uploadExcusePhoto`; raw `indexedDB` in `utils/sync.ts` + `persistentStorage.ts`.
- `src/client/localfirst/sync.ts` `authHeaders`/`pullLocalFirst` read `localStorage`, not server session re-derivation; identity server-side.
- `VITE_LOCAL_FIRST` not in `render.yaml`/`.env.example`.

---

## 6. Anything in the original task not done

**partial** — list of remaining gaps (not exhaustive proof, but no unsupported `done`):

- **VITE_LOCAL_FIRST not proven sole DB/fetch; legacy not deleted.** `sync-queue`, `/api/sync`, service worker, `offlineCapableFetch`, raw `fetch('/api/health')`, `uploadExcusePhoto`, `pullLocalFirst` remain. Requirement says preserve legacy when off; **not** delete legacy. `docs/local-first-design.md` "partial implementation."
- **`VITE_LOCAL_FIRST` not in render.yaml / .env.example;** flag default off; rollback flag off (`AUTH_ENFORCE=false`; `VITE_ENABLE_*=false`).
- **`applied_ops` entity-level reconstruction not done.** `applied_ops` stores op metadata (`op_id,user_id,entity_type,entity_id,result,reason,class_id,applied_at`); `GET /v2/pull` returns **applied_ops rows as `changes`**, not entity snapshots; `pullLocalFirst` doesn't rebuild local entities; no entity-level replay. `result` `applied|rejected|duplicate`; `hasAppliedOp` `result='applied'`; `markOp` no in-memory fallback; rejected retryable.
- **Instructor own-class not fully enforced.** `applyLocalFirstOp` `priv` = `ADMIN|INSTRUCTOR`, no `cls.instructorId===viewer.id`; `GET /v2/pull` instructor uses `instructorId===viewer.id`; legacy excuse `priv`; legacy class/attendance no role.
- **Role/ownership not on every `/api`.** See §3; `requireRole`/`requireAdmin` unused; `POST /api/users`, `DELETE /api/users`, class, attendance, legacy excuse, legacy `/api/sync` not role/ownership checked; `GET /api/users` returns PII; `POST /api/excuses` `studentId` from payload.
- **Full role/ownership + service-role-only key.** `SUPABASE_SERVICE_ROLE_KEY` server-only, no anon fallback; production refuses start without it; `VITE_SUPABASE_ANON_KEY` client only; `AUTH_ENFORCE=false` ignored in production. Postgres RLS scoped policies still not applied (default-deny + revoke).
- **RLS list not live-dumped; policies empty/default-deny; no scoped `anon`/`authenticated`; `auth.uid()` mapping not done; `NOT applied remotely` header in migration;** remote not re-verified live.
- **POST /api/sync/v2 conflict semantics not fully verified.** LWW per-field + HLC in `merge.ts` client + `applyOp` server; instructor/admin > student; `finalized`/`COMPLETED` non-priv rejected; roster tombstones; excuses append-only + validated transitions; soft deletes no resurrection — **code exists + unit `merge.test`/`applyOp.test`; server-authoritative attendance `manualCheckIn`; roster/class/session only `markOp` (no server field merge);** `applied_ops` not full entity reconstruction; **two-offline-device convergence tests are client `merge.test`, not `appRef` supertest;** `applied_ops` `convergence` in new supertest only checks pull scope.
- **`applied_ops` rejected/duplicate retained; failed ops retained + retry.** `markOp` `rejected`, not `applied`; repo `markStatus('failed')` not deleted; `retry`; `retryFailed`; `ackOp` only after `applied|duplicate`. **`importLegacyOutboxOnce` clears legacy `sync-queue` after `acked(...)`, but callback `async()=>{await syncLocalFirst(); return true;}` returns `true` even if `syncLocalFirst` ends `failed`** — requirement "clear old only after server acknowledgment" not strictly verified. `syncLocalFirst` `ackOp` only `applied|duplicate`. Legacy `/api/sync` `success`/`processedSyncIds` in-memory + `clear` behavior not re-audited.
- **Retry + legacy ack-clear + failed-ops not fully verified by `appRef` supertest.** New test only `GET /v2/pull`. `applyOp.test` no-db duplicate limited; `appliedOps.test` no-store. `repository.test` ack/retry/wipe fake-indexeddb. **no supertest `POST /api/sync/v2` forged/failed/retry/convergence on `appRef`.**
- **Excuse photos not out-of-sync proven; signed rendering not browser-verified.** §4. Photo upload separate retry; sync reference only. `GET /photo` signed 300. **`POST /api/excuses` `evidenceDataUrl` legacy;** `applyLocalFirstOp` excuse no photo handling.
- **No PII in IndexedDB / no PII in logs not exhaustively verified.** No credentials in IDB; `localStorage` token; logout wipe localFirst + legacy; `wipe`. `applied_ops` stores `user_id`,`entity_id`,`reason` (not full PII) but `class_id`. `dbStore` logs `error.message`. `console.warn`... `[DataStore]`. **No PII logs test.** `no-PII service worker` partial. `auth` no `console.log(token)`. `scripts` no secret print. 
- **Service worker not fully compliant.** `public/sw.js` precache app shell (`CORE_ASSETS` + `/` + initial assets); `localFirst` no PII API cache; when off caches `/api/classes`,`/api/sessions` only; `isCacheableApi`. But `API_CACHE_NAME`; `precache app shell only` strictly vs `/api/classes`,`/api/sessions` cache when off; `localFirst` flag. **legacy SW `/api/sync` when not localFirst.** `sw.js` no PII API under localFirst. Browser not verified.
- **SyncStatus.** `src/client/components/common/SyncStatus.tsx` `Saved on device`/`syncing`/`synced`/`failed` + `Last synced`. `SyncPhase` `saved-on-device`. `lastSyncedAt`. never plain `saved`. (not re-run UI.)
- **Offline tests.** `merge.test`: two offline devices converge; out-of-order + duplicate identical; instructor beats student; forged; failed retained; offline session + 30 attendance in order; soft delete. `repository.test`. **not browser airplane;** `MANUAL_TEST`.
- **Old outbox import once.** `importLegacyOutboxOnce`/`importOldOutboxOnce`; `legacyImported`; `AttendEaseOfflineDB` `sync-queue`; clear after ack; but `entity.type='class'` mapping + `return true` simplification; not verified.
- **`POST /api/sync` legacy preserved when off; `sync-queue` preserved; service worker preserved.** Not removed. `AUTH_ENFORCE` etc. But legacy `/api/sync` no per-op role; not local-first.
- **`docs/local-first-design.md`** written; **LWW per-field + HLC**; not Yjs/Automerge/PowerSync/ElectricSQL; **`Status: partial implementation`.** `merge.ts` `hlc.ts` `types.ts`. 
- **`MANUAL_TEST.md`, `BLOCKERS.md`, `docs/local-first-design.md`, `scripts/verify-supabase.ts`, `scripts/seed-demo-users.ts`, `scripts/bench.ts`, `scripts/bundle-metrics.mjs`.** `render.yaml` demo/fake false. 
- **Full `npm run build` NOT run on Termux** (`@rolldown`/esbuild native; `node_modules/.bin` empty; `ESBUILD_BINARY_PATH`,`LD_LIBRARY_PATH`,`ESBUILD_BINARY_PATH` quirks). Accepted manual `vite` + `esbuild`. `npm run lint`→`tsc` needs `.bin`/CI; `node node_modules/typescript/bin/tsc` works. `npm test` `node node_modules/tsx...`. **Render `buildCommand=npm ci --include=dev && npm run build`, `npm start`, `NODE_ENV=production`, `NODE_VERSION=22`.** Full build verify on Render/CI. `npm audit` 0. `tsc` clean. `npm test` 23/23. `git diff --check`.
- **Reverted Termux-only `node node_modules/...` lint/build scripts.** `lint=tsc --noEmit`, `build=npm run lint && vite build && esbuild ...`. But `test`/`bench` **still hardcode `node node_modules/tsx/...`** (works in CI; was not part of lint/build revert). `metrics:bundle` `node scripts/...`.
- **Demo/fake logins.** `VITE_ENABLE_DEMO_LOGINS`, `VITE_ENABLE_FAKE_LOGIN_FALLBACK` default false; testing-only; fake UI-only no server/sync; demo API users real seeded (`scripts/seed-demo-users.ts`; `DEMO_USER_PASSWORD`/`password123` in docs, **not printed**). `render.yaml` false. No self-reg instructor/admin. `POST /api/users` admin-only. `REGISTRATION_SECRET` removed.
- **Needs manual check (not done here; per instruction not counted as unmet-blocking):** full login in a browser; airplane-mode attendance; two-device conflict; logout wipe; full build on Render; signed excuse photo rendering; RLS live `pg_policies` dump; remote RLS re-apply; etc. `MANUAL_TEST.md`.

---

### Evidence commands run (read-only; no code changed)
- `node node_modules/typescript/bin/tsc --noEmit` → clean.
- `npm test` (`node node_modules/tsx/dist/cli.mjs --test`, `ESBUILD_BINARY_PATH`, `LD_LIBRARY_PATH`) → **23/23**, incl `sync.v2pull.test.ts`.
- `npm audit` → `found 0 vulnerabilities`.
- `git diff --check` → clean. `git push origin feat/local-first-sync` @ `9ab0c80`.
- `grep`/`sed` reads of `server.ts`, `src/server/**`, `src/client/**`, `public/sw.js`, `supabase/migrations/*`, `render.yaml`, `.env.example`.
- Read-only Supabase `createClient` probes: service vs anon read; `applied_ops` columns; `pg_policies` lookup → `Could not find the table ... in the schema cache`. No secrets printed. No DB writes by this `STATUS.md` generation.

## Verified live (this session, read-only + approved migration + seed)
- Supabase `oizcqembqtpdecnchkav`: `public` tables `users,class_sections,class_sessions,attendance_records,excuses,applied_ops`, **RLS enabled on all**; **`pg_policies=[]`** default-deny + revoke; advisors `rls_enabled_no_policy`(INFO), `function_search_path_mutable`, `auth_leaked_password_protection`(WARN).
- Scoped RLS `scoped_rls` applied; `pg_policies` now 8 scoped `authenticated` policies (see `supabase/migrations/20261205130000_scoped_rls.sql`).
- `excuse-photos` **private** `public=false`, `file_size_limit=5242880`, `allowed_mime_types=[image/jpeg,image/png,image/webp]`.
- Migration `applied_ops_entity_payload` **applied**; `applied_ops` now `+payload jsonb,+kind,+hlc,+entity`. (local file `20261205120000_applied_ops_entity_payload.sql`)
- Demo users `admin.test@`, `instructor.test@`, `student.test@attendease.edu` seeded as real Supabase Auth; already-existing noted; no secrets printed.
- Render **not verified**: `list_workspaces`/`list_projects` → `unauthorized` / no workspace; need user workspaceId + auth.

## Verified live — Render (this session)
- workspace `tea-d94uv9pkh4rs73fq7rq0`, service `srv-d9ne6knqj5pc73emr29g`, url `https://attendease-nusg.onrender.com`.
- PR #10 merged `7ffabb6`; autoDeploy `main`; deploy `dep-dca21rbbc2fs73e10ib0` **status=live**, `Build successful`, `npm start` `node dist-server/server.cjs`, `[Server] Running in production mode`, no errors.
- `GET /api/health` → **200** `{"status":"ok","app":"AttendEase","version":"1.0.0",...}`.
- **full `npm run build` passed on Render.**
- Env **names** present (values not printed): `AUTH_TOKEN_SECRET`,`SUPABASE_SERVICE_ROLE_KEY`,`SUPABASE_URL`,`SUPABASE_ANON_KEY`,`VITE_SUPABASE_URL`,`VITE_SUPABASE_ANON_KEY`,`VITE_ENABLE_DEMO_LOGINS`,`VITE_ENABLE_FAKE_LOGIN_FALLBACK`,... `NODE_ENV=production` (production logs); `NODE_VERSION`. No env var changed; `SUPABASE_SERVICE_ROLE_KEY` not printed; `AUTH_TOKEN_SECRET` not printed.
- Missing check: cannot read values; `NODE_ENV` not explicitly listed in keys but production confirmed. `SUPABASE_SERVICE_ROLE_KEY`/`AUTH_TOKEN_SECRET` presence-name only, non-empty not verified without printing. No `REGISTRATION_SECRET`. No `AUTH_ENFORCE`.

## RLS live test (read-only policies + temp rows, cleaned up; no real data touched)
- 8 pg_policies `authenticated` (SQL in STATUS/query): applied_ops_select_scoped; attendance_read_scoped; attendance_write_privileged; class_sections_read_scoped; class_sections_write_own_instructor; class_sessions_scoped; excuses_scoped; users_select_own_or_admin. **anon has none.** `grant select authenticated` + `class_sections/attendance insert/update/delete` added (`scoped_rls_grants`).
- **Student JWT (`signInWithPassword`, seeded student) direct Supabase REST:** can read only own rows; `users own=true`, `users other=false`, `attendance own=true`, `attendance other-student=false`, `applied_ops own=true`, `applied_ops other=false`, `excuse own=true`, `class enrolled=true`, `leakOtherStudent=false`; **cannot write any table** (insert blocked on users/class_sections/class_sessions/attendance_records/excuses/applied_ops); temp `TMP-RLS-*` rows inserted via service key + `applied_ops`/`class_*`/`attendance`/`excuses`/`users` **cleaned up**.
- **anon:** `permission denied for table ...`, `count=0`, `writeBlocked=true` on all tables.
- Caveat: `applied_ops` temp `applied_ops_select_scoped` count includes own+class... own-row `eq` checks pass (`other blocked`); `applied_ops` read-scope not admin.
- No secrets printed; no real data rows touched.

## RLS grants + role check (live, `scoped_rls_grants` + `rls_role_check` applied)
- `information_schema.role_table_grants` public: **anon none.** `authenticated`: SELECT on users/applied_ops/class_sessions/excuses; SELECT+INSERT+UPDATE+DELETE on class_sections/attendance_records (writes gated by policy + role); class_sessions/excuses/applied_ops **no write**. Writes restricted admin/own-instructor; class_sessions read-scoped.
- **(a)** seeded student JWT `INSERT class_sections instructorId=<self>` → **blocked** `new row violates row-level security policy`. temp cleaned.
- **(b)** instructor A vs instructor B temp class/session/attendance/excuse: **A cannot read B**; temp cleaned.
- **(c)** admin JWT reads instructor B class/session/attendance/excuse; temp cleaned.
- `class_sections_write_own_instructor` + `attendance_write_privileged`: require `attendease_is_admin()` or `attendease_is_instructor_or_admin()` + own-instructor; `attendease_is_instructor_or_admin` reads `users.role`.
- `attendease_is_admin` `security definer set search_path=public`; `revoke execute from anon,public`; `attendease_is_instructor_or_admin` `set search_path=public` `revoke anon,public`. No secrets printed; no real rows touched.

## Registration hardening + RLS role check + Supabase Auth check
- `POST /api/auth/register` public **STUDENT-only**; `AuthService.register` now requires **pre-loaded roster match (users.studentId LRN + name, role STUDENT)** OR **admin-issued `inviteCode == REGISTRATION_INVITE_CODE`**; reject 403 otherwise; no instructor/admin self-reg; `supabase.auth.admin.createUser`; `studentId`/`inviteCode` added; `supabase` check after gate. `src/server/services/auth.register.test.ts`. no secrets printed. `REGISTRATION_SECRET` unrelated.
- RLS `20261205140000_rls_role_check.sql` applied `rls_role_check`: `attendease_is_admin` `search_path=public` revoke anon/public; `attendease_is_instructor_or_admin` (users.role) `search_path=public` revoke anon/public; `class_sections_write_own_instructor` + `attendance_write_privileged` require instructor/admin + own-instructor; `grant`... `applyOp`.
- **Supabase Auth via MCP:** `get_project` ACTIVE_HEALTHY; `get_advisors` `auth_leaked_password_protection` **disabled** (WARN), `authenticated_security_definer_function_executable` for `attendease_is_admin`/`attendease_is_instructor_or_admin`, `function_search_path_mutable` pre-existing. `auth.config` relation does not exist; **could not read public-signup/email-confirmation settings via MCP SQL**; **not changed**. (App-level `/api/auth/register` hardened independently.)
