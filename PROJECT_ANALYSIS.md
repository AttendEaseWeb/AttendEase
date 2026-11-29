# AttendEase Project Analysis

**Generated:** 2026-11-28  
**Repository analyzed:** `/storage/emulated/0/AttendEase/AttendEase`  
**Remote:** `https://github.com/AttendEaseWeb/AttendEase.git` (`.git/config:8-13`)  
**Current branch:** `main` (`.git/HEAD:1`)  
**Analysis mode:** Read-only source review. No application files were modified except this documentation file.

## How to read this document

- **Verified** means the behavior is directly observable in the cited source.
- **Inference** means the behavior follows from cited code plus documented platform/runtime semantics.
- **External/unverified** means it depends on deployed secrets, Supabase schema/RLS, browser state, or platform behavior that is not present in the repository.
- This analysis intentionally separates confirmed defects from risks that require runtime or deployment verification.

---

# 1. Executive summary

AttendEase is a non-trivial school attendance management PWA built with React 19, Vite, TypeScript, Tailwind CSS 4, Motion, Lucide icons, Express 4, Supabase, EmailJS, and OneSignal. It supports class-section management, sessions, roster management, attendance capture, absence justification, excuse requests with photo evidence, parent notification attempts, XLSX/PDF/CSV exports, role-aware UI, and an offline mutation queue.

The product surface is substantial and the client has a coherent feature-oriented structure. However, the review identified several release-blocking issues:

| Priority | Finding | Consequence |
|---|---|---|
| **P0** | Every API route is public; there is no server-side authentication, authorization, or ownership enforcement (`server.ts:39-43`, `src/server/routes/router.ts:22-28`). | Any internet caller can read users/attendance/PII and mutate classes, users, attendance, excuses, and sync operations. |
| **P0** | Login/register accepts caller-selected roles, passwords are ignored, tokens are unsigned Base64 JSON, and the client fabricates a local authenticated user after failed logins (`src/server/services/auth.service.ts:10-82`, `src/client/context/AuthContext.tsx:67-99`). | Unauthenticated admin/role escalation is possible, and the client role gate is not a security control. |
| **P0** | Offline sync can permanently discard failed or unsupported operations (`public/sw.js:173-189`, `src/server/routes/sync.routes.ts:134-154`). | Excuses, justifications, approvals, registrations, and failed attendance records can be silently lost. |
| **P0** | The service worker imports a third-party CDN script at the top level and does not precache Vite’s hashed application bundles (`public/sw.js:1-9`). | CDN blocking/offline can prevent the worker from installing; a fresh offline install is not guaranteed to have the application JS/CSS. |
| **P0** | The production build publishes `dist/server.cjs` and its source map through `express.static(dist)` (`package.json:8`, `server.ts:54-67`). | Server bundle and source map can be publicly downloaded. |
| **P1** | Supabase failures silently fall back to process-memory storage without reconciliation (`src/server/db/store.ts:19-49`, `73-177`, `197-302`, `430-595`). | A write can be acknowledged in memory, then disappear when Supabase reads resume. |
| **P1** | Attendance “geofencing” is fake: no enrollment, session-state, time-window, radius, or server-side distance validation is performed (`src/server/services/attendance.service.ts:28-72`). | Any caller can mark a student present from anywhere. |
| **P1** | Excuse evidence images are sent as Base64 JSON while Express’ default JSON limit is 100 KB (`server.ts:24-26`; body-parser documented default). | Typical phone photos are likely to be rejected with HTTP 413. |
| **P1** | No database schema, migrations, RLS policies, or seed fixtures are committed. | Deployment schema and API expectations can drift; RLS behavior cannot be verified from the repository. |
| **P2** | The app has no automated test suite, no strict type checking configuration, and `npm run lint` is only `tsc --noEmit` (`package.json:6-13`, `tsconfig.json:1-29`). | The build can bundle code that fails type checking; regressions have no visible safety net. |

---

# 2. System snapshot

## 2.1 Runtime shape

```text
Browser PWA / React 19 SPA
  ├─ Service worker (`/sw.js`)
  │    ├─ Cache Storage app shell + runtime cache
  │    ├─ Cache Storage API GET responses
  │    └─ Background Sync → IndexedDB outbox → POST /api/sync
  ├─ IndexedDB outbox (`AttendEaseOfflineDB.sync-queue`)
  ├─ localStorage: user, token, instructor schedule
  └─ REST calls to same-origin Express server

Express process
  ├─ /api routes
  │    ├─ auth, users, classes, sessions, attendance, excuses, sync
  │    └─ services → dbStore
  ├─ Supabase JS client
  ├─ EmailJS Node client
  ├─ OneSignal REST API
  └─ Vite dev middleware OR static `dist/` + SPA fallback
```

## 2.2 Core stack and scripts

| Area | Detail | Evidence |
|---|---|---|
| Client | React 19, React DOM 19, Motion, Lucide, Tailwind CSS 4 | `package.json:14-28` |
| Build | Vite 8, `@vitejs/plugin-react`, Tailwind Vite plugin, manual vendor chunks | `vite.config.ts:1-42` |
| Server | Express 4, Vite middleware in dev, static production hosting | `server.ts:13-78` |
| Database | Supabase JS with in-memory fallback | `src/server/db/supabase.ts:10-17`, `src/server/db/store.ts:10-49` |
| Server build | `vite build && esbuild server.ts --bundle ... --outfile=dist/server.cjs --sourcemap` | `package.json:8` |
| Lint | `tsc --noEmit` only | `package.json:12` |
| Deployment | Render Node web service | `render.yaml:1-9` |
| CI | Node 20.x/22.x, `npm ci`, type check, build; no tests | `.github/workflows/ci.yml:1-33` |
| App metadata | Name/description still generic; package name is `react-example`, version `0.0.0` | `package.json:1-5`, `metadata.json:1-6` |

## 2.3 Repository inventory

### Root/config

- `.env.example`
- `.gitignore`
- `AGENTS.md`
- `bun.lock`
- `index.html`
- `metadata.json`
- `package-lock.json`
- `package.json`
- `render.yaml`
- `server.ts`
- `tsconfig.json`
- `vite.config.ts`
- `.github/workflows/ci.yml`
- `PROJECT_ANALYSIS.md`

### Public assets

- `public/favicon.ico`
- `public/icon-192.png`
- `public/icon-512.png`
- `public/manifest.json`
- `public/OneSignalSDKWorker.js`
- `public/sw.js`

### Client

```text
src/App.tsx
src/main.tsx
src/index.css
src/client/context/AuthContext.tsx
src/client/context/NotificationContext.tsx
src/client/context/ScheduleContext.tsx
src/client/hooks/useDebounce.ts
src/client/hooks/useOnlineStatus.ts
src/client/utils/exportUtils.ts
src/client/utils/haptics.ts
src/client/utils/sync.ts
src/client/components/common/AppLoading.tsx
src/client/components/common/Badge.tsx
src/client/components/common/Button.tsx
src/client/components/common/Card.tsx
src/client/components/common/Input.tsx
src/client/components/common/Modal.tsx
src/client/components/common/StatCard.tsx
src/client/components/layout/Navbar.tsx
src/client/components/layout/FloatingDock.tsx
src/client/components/schedule/ScheduleModal.tsx
src/client/components/schedule/ScheduleNotice.tsx
src/client/features/auth/pages/AuthPage.tsx
src/client/features/dashboard/pages/DashboardPage.tsx
src/client/features/dashboard/components/DashboardStats.tsx
src/client/features/dashboard/components/RecentActivityList.tsx
src/client/features/events/pages/ClassesPage.tsx
src/client/features/events/components/ClassCard.tsx
src/client/features/events/components/ClassFormModal.tsx
src/client/features/events/components/SectionDetailModal.tsx
src/client/features/events/components/TakeAttendanceModal.tsx
src/client/features/events/components/ViewExcuseModal.tsx
src/client/features/attendance/pages/AttendancePage.tsx
src/client/features/attendance/components/AttendanceTable.tsx
src/client/features/attendance/components/ExcuseRequestModal.tsx
src/client/features/attendance/components/JustificationModal.tsx
src/client/features/attendance/components/ManualCheckInModal.tsx
src/client/features/users/pages/UsersPage.tsx
src/client/features/users/components/UserTable.tsx
src/client/features/users/components/AddUserModal.tsx
```

### Server/shared

```text
server.ts
src/server/db/supabase.ts
src/server/db/store.ts
src/server/middleware/errorHandler.ts
src/server/routes/router.ts
src/server/routes/auth.routes.ts
src/server/routes/user.routes.ts
src/server/routes/class.routes.ts
src/server/routes/attendance.routes.ts
src/server/routes/excuse.routes.ts
src/server/routes/sync.routes.ts
src/server/services/auth.service.ts
src/server/services/user.service.ts
src/server/services/class.service.ts
src/server/services/attendance.service.ts
src/server/services/email.service.ts
src/server/services/onesignal.service.ts
src/shared/types/auth.ts
src/shared/types/class.ts
src/shared/types/attendance.ts
src/shared/utils/date.ts
```

---

# 3. Product features and user flows

## 3.1 Authentication

**Verified client behavior**

- Unauthenticated users see `AuthPage` (`src/App.tsx:87-91`).
- Users choose `STUDENT`, `INSTRUCTOR`, or `ADMIN` before login/registration (`src/client/features/auth/pages/AuthPage.tsx:228-265`).
- Student manual login uses an LRN rather than password validation (`AuthPage.tsx:71-93`, `345-365`).
- Registration collects name, gender, optional LRN, email, password, and caller-selected role (`AuthPage.tsx:95-112`, `267-367`).
- Three one-click demo accounts and the literal password `password123` are exposed in client source (`AuthPage.tsx:55-69`, `174-220`).

**Verified server behavior**

- Login accepts email or LRN (`src/server/routes/auth.routes.ts:6-17`).
- A password is destructured but never checked or stored (`auth.service.ts:10-50`; `src/shared/types/auth.ts:16-35`).
- An unknown email auto-registers using `req.role || "STUDENT"` (`auth.service.ts:19-36`).
- LRN login is lookup-only; knowing the LRN authenticates that student (`auth.service.ts:12-17`).
- Registration accepts caller-selected role, including `ADMIN` (`auth.service.ts:53-82`).
- Tokens are unsigned Base64 JSON with no expiry or revocation (`auth.service.ts:38-50`, `73-82`).

**Verified client authentication fallback**

`AuthContext.login()` throws when the server response is not OK, then catches that error and creates a local user using the requested role (`src/client/context/AuthContext.tsx:75-98`). The role can be `ADMIN` because the auth page allows it. User/token are persisted in `localStorage` (`AuthContext.tsx:35-65`). No API request in the reviewed code attaches the token.

## 3.2 Role-aware navigation and client permissions

Client-side capability matrix:

| Capability | Student | Instructor | Admin |
|---|---:|---:|---:|
| Dashboard | Yes | Yes | Yes |
| Attendance page | Yes | Yes | Yes |
| Submit excuse/justify absence | Yes | Review | Review |
| Classes tab | No | Yes | Yes |
| Create/edit/delete sections | No | Yes | Yes |
| Launch sessions/capture attendance | No | Yes | Yes |
| Configure instructor schedule | No | Yes | No |
| User directory/add/delete users | No | No | Yes |

Evidence: `src/client/components/layout/FloatingDock.tsx:66-73`, `src/App.tsx:38-45`, `132-134`, `src/client/features/attendance/pages/AttendancePage.tsx:103-145`, `src/client/features/events/pages/ClassesPage.tsx:265-268`, `349-369`.

These checks are UI-only. The server does not enforce equivalent permissions.

## 3.3 Dashboard

- Fetches attendance stats, sessions, and excuse inbox (`DashboardPage.tsx:24-78`).
- Shows role-aware welcome and KPI cards (`DashboardPage.tsx:86-114`, `DashboardStats.tsx:25-67`).
- Instructors/admins can approve/reject excuse requests (`DashboardPage.tsx:35-48`, `119-145`).

Known gaps:

- `activeSessions` is fetched but never rendered (`DashboardPage.tsx:26-27`, `64-72`).
- `RecentActivityList` is implemented but not integrated (`RecentActivityList.tsx:1-89`).
- `+3.5%` trend is hard-coded (`DashboardStats.tsx:38-47`).
- Missing/empty metrics are presented as plausible values (`5`, `95%`, `98%`) instead of “not available” (`DashboardStats.tsx:30-64`).
- `onNavigateToTab` is accepted but unused (`DashboardPage.tsx:19-23`).

## 3.4 Classes and sections

Verified capabilities:

- Grade 7–12 browsing with JHS/SHS and grade filters (`ClassesPage.tsx:40-91`, `460-583`).
- Search by section, subject, instructor, or strand (`ClassesPage.tsx:285-301`).
- Collapsible grade groups and expand/collapse all (`ClassesPage.tsx:190-211`, `585-791`).
- Class create/edit/delete and roster management (`ClassesPage.tsx:241-267`, `349-369`; `ClassFormModal.tsx:239-293`, `521-614`).
- Subject suggestions, custom subjects, duplicate prevention, grade/strand inference (`ClassFormModal.tsx:37-157`, `433-519`).
- Section detail with subject-specific attendance summaries and CSV export (`SectionDetailModal.tsx:113-170`, `284-334`, `481-728`).
- Instructor schedule matching highlights an ongoing section (`ScheduleContext.tsx:57-78`; `ClassesPage.tsx:303-396`).

## 3.5 Instructor schedule

- Instructor schedules are stored per user in `localStorage` (`ScheduleContext.tsx:40-55`).
- A one-minute interval checks the current day/time and exposes an active entry (`ScheduleContext.tsx:57-78`).
- The dashboard shows a notice until configured (`ScheduleNotice.tsx:7-58`).
- The schedule modal fetches all classes and filters by instructor ID (`ScheduleModal.tsx:41-62`).

Gaps:

- Only Monday–Friday UI tabs are exposed, although the model allows days 0–6 (`ScheduleModal.tsx:10-18`, `98-113`; `ScheduleContext.tsx:4-11`).
- Schedules are local-only and are not synchronized server-side.
- Corrupt JSON is parsed without `try/catch` (`ScheduleContext.tsx:40-48`).
- Overnight ranges are not supported (`ScheduleContext.tsx:57-72`).
- `hideNotice` is not persisted (`ScheduleContext.tsx:33-38`).

## 3.6 Attendance capture

- Instructor/admin can launch a session from section detail (`SectionDetailModal.tsx:221-261`).
- `TakeAttendanceModal` loads roster and initializes every student to `PRESENT` (`TakeAttendanceModal.tsx:192-224`, `213-216`).
- List mode supports Present/Late/Absent/Excused (`TakeAttendanceModal.tsx:424-513`).
- Swipe mode maps right → Present, left → Absent, up → Excused, down → Late (`TakeAttendanceModal.tsx:39-67`).
- Save creates one session and one attendance record per student (`TakeAttendanceModal.tsx:251-301`).

Behavioral gaps:

- Undo decrements the card index but does not restore the previous status (`TakeAttendanceModal.tsx:226-244`).
- Any existing excuse request makes a student appear “Excused”, regardless of pending/approved/rejected state (`TakeAttendanceModal.tsx:470-477`).
- Swipe mode’s excuse prop is not passed, so that link cannot appear (`TakeAttendanceModal.tsx:39-45`, `120-126`, `413-421`).
- Save does not require review of every student; defaults can be saved as an all-present roster (`TakeAttendanceModal.tsx:593-606`).
- Offline save can fail catastrophically because queued operations are not guaranteed to replay in creation order; see §7.5.

## 3.7 Attendance history, justification, excuses, and exports

- Students query only their own attendance; instructors/admins request all records (`AttendancePage.tsx:38-52`).
- The page shows total, present, late, and excused/absent KPIs (`AttendancePage.tsx:149-187`).
- Desktop table and mobile cards are provided (`AttendanceTable.tsx:106-320`).
- Search/status/grade filters are implemented (`AttendanceTable.tsx:24-104`).
- XLSX and PDF exports are dynamically imported (`exportUtils.ts:3-89`).
- Students can submit justifications and excuse requests with optional image evidence (`JustificationModal.tsx:34-109`; `ExcuseRequestModal.tsx:61-159`).
- Instructors/admins can approve/reject justifications and use manual attendance override (`JustificationModal.tsx:58-138`; `ManualCheckInModal.tsx:35-89`).

## 3.8 Admin user directory

- Search and role filtering are implemented (`UserTable.tsx:19-174`).
- Admin can add a student with parent contact info, LRN, and optional class enrollment (`AddUserModal.tsx:68-240`).
- Admin can delete users (`UserTable.tsx:36-54`).

---

# 4. Server architecture

## 4.1 Bootstrap and middleware

Verified request-processing order in `server.ts`:

1. JSON body parser (`server.ts:24-26`)
2. URL-encoded body parser (`server.ts:24-26`)
3. CORS middleware with wildcard origin (`server.ts:28-37`)
4. `/api` router (`server.ts:39-40`)
5. Central error handler (`server.ts:42-43`)
6. Vite middleware in development OR production static/SPA middleware (`server.ts:45-73`)

Issues:

- CORS allows all origins and all major methods (`server.ts:28-37`).
- CORS allows `Authorization`, `x-user-id`, `x-user-role`, and `x-user-name`, but none are consumed by any route (`server.ts:29-32`; route inventory).
- The error handler is installed before Vite/static middleware, so it does not centrally handle downstream Vite/static errors (`server.ts:42-73`).
- The server hardcodes port `3000` rather than consuming `process.env.PORT` (`server.ts:20-23`, `76-78`). Render’s official web-service guidance recommends binding to `PORT`; it says a different port is usually detected, so this is a portability/operational risk rather than a guaranteed failure.
- An hourly interval checks for local hour `0` and calls `dbStore.cleanupOldExcusePhotos()` (`server.ts:86-92`).

## 4.2 Error handling

`errorHandler` returns `err.message` directly and defaults ordinary errors to HTTP 500 (`src/server/middleware/errorHandler.ts:7-25`). No reviewed domain service sets `statusCode`, so validation/not-found failures from services generally become 500. Body-parser errors expose both `status`/`statusCode`; therefore malformed/oversized payloads can map to 4xx through this handler.

## 4.3 Health check

`GET /api/health` always returns `status: "ok"` with app/version/timestamp/environment (`src/server/routes/router.ts:11-20`). It is a process liveness check, not a Supabase/notification/readiness check.

---

# 5. HTTP API inventory

There are 30 registered API endpoints. None is authenticated or authorized by server middleware.

## 5.1 System/auth

| Method | Path | Notes | Evidence |
|---|---|---|---|
| GET | `/api/health` | Always 200 | `router.ts:11-20` |
| POST | `/api/auth/login` | Requires email or LRN; ignores password; auto-registers unknown email with supplied role | `auth.routes.ts:6-17`; `auth.service.ts:10-50` |
| POST | `/api/auth/register` | Requires name/email/role; accepts caller-selected privileged role | `auth.routes.ts:19-38`; `auth.service.ts:53-82` |

## 5.2 Users

| Method | Path | Notes | Evidence |
|---|---|---|---|
| GET | `/api/users` | Public full user directory, including parent contact fields | `user.routes.ts:8-15`; `src/shared/types/auth.ts:3-14` |
| GET | `/api/users/:id` | Public lookup | `user.routes.ts:17-25` |
| POST | `/api/users` | Name required; role defaults to STUDENT but caller can choose other roles; accepts client-provided ID/createdAt | `user.routes.ts:27-85` |
| DELETE | `/api/users/:id` | Public delete; no cascade cleanup | `user.routes.ts:87-95`; `store.ts:179-195` |

## 5.3 Classes/sessions

| Method | Path | Notes | Evidence |
|---|---|---|---|
| GET | `/api/classes` | Public list, no pagination | `class.routes.ts:7-14` |
| GET | `/api/classes/:id` | Public lookup | `class.routes.ts:16-24` |
| POST | `/api/classes` | Public create; server derives grade category/count | `class.routes.ts:26-33`; `class.service.ts:13-41` |
| PUT | `/api/classes/:id` | Public update; missing class becomes 500 | `class.routes.ts:35-42`; `class.service.ts:43-59` |
| DELETE | `/api/classes/:id` | Public delete; always 200 even if false; no cascade | `class.routes.ts:44-51`; `store.ts:286-302` |
| POST | `/api/classes/:id/enroll` | Public; no student/role/ownership validation | `class.routes.ts:54-62`; `store.ts:304-319` |
| POST | `/api/classes/:id/unenroll` | Public; same validation gaps | `class.routes.ts:64-72`; `store.ts:321-335` |
| PUT | `/api/classes/:id/students` | Public; empty roster accepted | `class.routes.ts:74-85`; `class.service.ts:83-94` |
| GET | `/api/sessions` | Public list, no pagination | `class.routes.ts:88-95` |
| GET | `/api/sessions/:id` | Public lookup | `class.routes.ts:97-105` |
| POST | `/api/sessions` | Public create; no session lifecycle/status rules | `class.routes.ts:107-115`; `class.service.ts:105-136` |

There is no endpoint to update, complete, cancel, or delete a session.

## 5.4 Attendance

| Method | Path | Notes | Evidence |
|---|---|---|---|
| GET | `/api/attendance` | Public; optional `sessionId` or `studentId`; session wins if both supplied | `attendance.routes.ts:6-23` |
| GET | `/api/attendance/stats` | Public; no ownership check | `attendance.routes.ts:25-35` |
| POST | `/api/attendance/checkin` | Requires IDs; no enrollment/session status/geofence validation; hardcodes 12 m distance | `attendance.routes.ts:37-56`; `attendance.service.ts:28-72` |
| POST | `/api/attendance/manual` | Requires IDs/status but does not validate status enum, enrollment, or actor role | `attendance.routes.ts:58-76`; `attendance.service.ts:74-145` |
| POST | `/api/attendance/justification` | Public; no record ownership check | `attendance.routes.ts:78-89`; `attendance.service.ts:148-154` |
| POST | `/api/attendance/justification/resolve` | Public; no reviewer role/ownership check | `attendance.routes.ts:91-102`; `attendance.service.ts:156-164` |

## 5.5 Excuses

| Method | Path | Notes | Evidence |
|---|---|---|---|
| POST | `/api/excuses` | Public; Base64 evidence accepted | `excuse.routes.ts:8-35` |
| GET | `/api/excuses/student/:id` | Public | `excuse.routes.ts:37-44` |
| GET | `/api/excuses/class/:id` | Public | `excuse.routes.ts:46-53` |
| GET | `/api/excuses/instructor/:id` | Public | `excuse.routes.ts:55-62` |
| PUT | `/api/excuses/:id/status` | Public; arbitrary status accepted | `excuse.routes.ts:64-74` |

## 5.6 Sync

| Method | Path | Notes | Evidence |
|---|---|---|---|
| POST | `/api/sync` | Public bulk replay endpoint; processes operations sequentially; returns HTTP 200 even if individual operations error | `sync.routes.ts:12-161` |

---

# 6. Data layer

## 6.1 In-memory collections

`DataStore` owns process-local arrays for users, classes, sessions, attendance records, and public excuse requests (`src/server/db/store.ts:10-17`). The singleton is exported as `dbStore` (`store.ts:688`).

## 6.2 Supabase connection

Supabase is initialized only if URL and key environment variables exist (`src/server/db/supabase.ts:10-17`). It accepts either server-side `SUPABASE_*` or Vite-style `VITE_SUPABASE_*` variables. The repository does not contain schema SQL, migrations, RLS policies, indexes, constraints, or seed fixtures.

## 6.3 Failure/fallback policy

Verified in `store.ts`:

- Supabase is used only when configured and not disabled by a network-error circuit breaker (`store.ts:19-21`).
- Network errors disable Supabase globally for five minutes (`store.ts:36-45`).
- Non-network errors are logged but not thrown (`store.ts:46-49`).
- Reads return Supabase rows on success; otherwise memory (`store.ts:73-144`, `197-229`, `430-499`).
- Writes mutate memory and return success even when Supabase write fails (`store.ts:146-177`, `232-253`, `501-563`).

This is not a dual-write/reconciliation model. A record acknowledged in memory is not copied to Supabase later. Once Supabase queries succeed again, successful reads return Supabase data and can omit memory-only records.

## 6.4 Implied Supabase tables

The schema is not committed. Table shapes are inferred from calls:

| Table | Observed usage | Notes |
|---|---|---|
| `users` | select/insert/delete; retry omits `gender` on missing-column error | `store.ts:73-177` |
| `class_sections` | select/insert/update/delete; JSON stringifies subjects and student IDs | `store.ts:197-302` |
| `class_sessions` | select/insert/update | `store.ts:337-428` |
| `attendance_records` | select/insert/update; JSON stringifies verified location; upsert by session+student | `store.ts:430-595` |
| Excuse requests | memory only | `store.ts:656-685` |

Offline sync payloads add `__syncId` and `__timestamp` to payload objects (`src/client/utils/sync.ts:28-62`). Class/session creation spreads the full payload into persisted objects (`class.service.ts:29-38`, `112-128`; `store.ts:232-249`, `388-403`). Unless those columns exist, Supabase/PostgREST returns `PGRST204` for unknown columns; Supabase documents this behavior for insert payloads with unknown columns.

## 6.5 Referential integrity

Verified gaps:

- Deleting a user only removes the user row/array entry (`store.ts:179-195`).
- Deleting a class only removes the class section (`store.ts:286-302`).
- No reviewed code removes deleted users/classes from rosters, sessions, attendance, excuses, or notification workflows.

## 6.6 Attendance count and stats integrity

- `attendedCount` starts at zero on session creation (`class.service.ts:112-128`).
- Every newly inserted attendance record increments `attendedCount`, regardless of status, including `ABSENT` and `EXCUSED` (`store.ts:529-542`, `549-561`).
- Updating an existing record does not recalculate the count (`store.ts:519-527`).
- Per-student stats use all sessions in the system as the denominator, including unrelated/upcoming/cancelled sessions (`store.ts:597-607`).
- Global stats use only active/completed sessions as the denominator (`store.ts:602-607`).
- JHS/SHS rates use records—not eligible sessions—as denominator and default to 100% when empty (`store.ts:623-640`).
- `totalClasses` counts all classes, not the student’s classes (`store.ts:609`, `642-644`).

Consequently, `attendedCount` is closer to “number of attendance rows” than “number of present/late students,” and per-student statistics can be materially wrong.

## 6.7 Excuse evidence retention

Excuse requests and evidence are only in memory (`store.ts:656-685`). `cleanupOldExcusePhotos()` clears evidence whose `createdAt` date is not today’s UTC date (`store.ts:678-685`). The process restarts/deployments lose all excuses, including approved/rejected requests.

---

# 7. PWA, offline behavior, and synchronization

## 7.1 Installability checklist

| Criterion | Status | Evidence/notes |
|---|---|---|
| Manifest linked | Pass | `index.html:14` |
| Name/short name | Pass | `public/manifest.json:2-3` |
| Start URL `/` | Pass | `manifest.json:5` |
| Standalone display | Pass | `manifest.json:6` |
| 192/512 icons | Pass | `manifest.json:7-31` |
| Maskable artwork | Weak | Ordinary icons are re-declared maskable; no dedicated safe-zone artwork |
| Service worker registered at `/sw.js` | Pass | `src/main.tsx:5-8`; `src/client/utils/sync.ts:64-91` |
| Fetch handler | Pass | `public/sw.js:37-115` |
| Complete deterministic offline app shell | Fail | Only `/`, `/index.html`, manifest, and icons are precached (`sw.js:3-9`); no hashed Vite JS/CSS |
| Runtime installability | Not verified | No browser/Lighthouse audit was possible in this environment |

## 7.2 Service worker lifecycle

- Cache name: `attendease-cache-v11` (`public/sw.js:2`).
- Install caches five URLs (`sw.js:3-9`, `11-19`). `cache.addAll` fails atomically if any request fails.
- `skipWaiting()` is called during install (`sw.js:18`).
- Activate deletes every cache except `attendease-cache-v11` (`sw.js:21-35`). This also deletes `attendease-api-cache` and any other cache on the same origin.
- `clients.claim()` is called during activate (`sw.js:34`).
- Navigation requests are network-first with cached HTML fallback (`sw.js:76-94`).
- API GETs are network-first, cached on HTTP 200, and fall back to cache or a synthetic HTTP 200 empty body (`sw.js:40-73`).
- Static assets are cache-first and runtime-cached on HTTP 200 (`sw.js:96-115`).

## 7.3 Third-party service worker coupling

`public/sw.js:1` performs a top-level `importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js")`. A failed import during worker script evaluation prevents the entire worker from installing. This means OneSignal CDN blocking/offline can disable all local PWA behavior even though the app does not currently use browser push.

`public/OneSignalSDKWorker.js` imports OneSignal and `/sw.js`, but nothing registers it. It is dead code and a future collision trap.

## 7.4 Offline mutation outbox

Verified client behavior in `src/client/utils/sync.ts`:

- IndexedDB database: `AttendEaseOfflineDB`, version 1.
- Object store: `sync-queue`, keyed by random UUID.
- Mutations are queued when `navigator.onLine` is false or `fetch` rejects (`sync.ts:105-225`).
- Queue entries include URL, method, headers, payload, timestamp, `__syncId`, and `__timestamp` (`sync.ts:28-62`).
- For queued POSTs, the client fabricates an ID/createdAt and returns a synthetic HTTP 202 `success:true` response (`sync.ts:128-166`, `189-225`).
- Callers generally treat `202` as success and show a saved-success toast.
- Login/register payloads are queued, including submitted passwords (`AuthContext.tsx:67-106`; `sync.ts:118-135`).
- The mocked login/register response does not contain `user`/`token`, so an offline login does not establish a real authenticated session.
- GET failures check `attendease-api-cache`; if a cached array exists, it prepends relevant pending POST payloads (`sync.ts:226-281`).
- The merge filter uses substring matching (`item.url.includes(url.split("?")[0])`), so one endpoint’s pending payload can be injected into another matching list.
- If no cache exists, it returns `[]` or `{}` with HTTP 200 and `X-Offline-Fallback: true` (`sync.ts:283-293`), masking “offline/unavailable” as “empty.”

## 7.5 Background sync semantics

Service worker behavior:

- On `sync-data`, it reads the entire queue and POSTs it to `/api/sync` (`public/sw.js:156-204`).
- IndexedDB `getAll()` returns object-store records in key order; keys are random UUIDs, not creation timestamps. Therefore the replay order is not the order in which mutations were queued.
- On any successful HTTP response, the worker deletes every queued item (`sw.js:184-189`).

Server behavior:

- `/api/sync` marks unsupported operations as `handled_fallback` without executing them (`sync.routes.ts:134-139`).
- It adds fallback/duplicate IDs to a process-local `Set` (`sync.routes.ts:29-36`, `141-143`).
- It always returns HTTP 200 for a structurally valid batch, even when individual results contain `status:"error"` (`sync.routes.ts:144-154`).
- Therefore failed, unsupported, and out-of-order operations are deleted by the service worker.

Supported replay operations:

- `POST /api/attendance/manual`
- `POST /api/attendance/checkin`
- `POST /api/users`
- `POST /api/classes`
- `POST /api/sessions`
- `PUT /api/classes/:id`
- `DELETE /api/classes/:id`
- `DELETE /api/users/:id`

Important unsupported operations that the UI can queue:

- `POST /api/auth/login`
- `POST /api/auth/register`
- `POST /api/excuses`
- `PUT /api/excuses/:id/status`
- `POST /api/attendance/justification`
- `POST /api/attendance/justification/resolve`

These are marked fallback and then deleted.

Additional offline attendance failure path:

1. `TakeAttendanceModal` queues a session POST and then many attendance manual POSTs (`TakeAttendanceModal.tsx:251-301`).
2. `offlineCapableFetch` injects a client ID into the session payload (`sync.ts:128-135`), and `ClassService.createSession` preserves that supplied ID (`class.service.ts:112-128`). So the session ID linkage itself is not the main issue.
3. The queue’s random UUID keys make `getAll()` return entries in arbitrary key order.
4. If child attendance operations are replayed before the session, they fail with “Session not found.”
5. The HTTP batch still returns 200.
6. The service worker deletes all queue items, including the session and all failed child records.

## 7.6 Offline readiness verdict

The app has meaningful offline plumbing, but it does not yet provide trustworthy offline correctness. Current offline behavior can present queued work as saved, discard failed/unsupported work, mix incompatible pending shapes into list responses, expose credentials in IndexedDB, and return HTTP 200 empty fallbacks that hide unavailable data.

---

# 8. External integrations

## 8.1 Supabase

- Used as the primary database with silent memory fallback.
- Credentials are read from `VITE_SUPABASE_URL`/`SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`/`SUPABASE_ANON_KEY` (`supabase.ts:10-17`).
- No service-role/auth design, migrations, constraints, or RLS policies are present.
- External/unverified: actual table definitions, privileges, RLS, indexes, and deployed data behavior.

## 8.2 EmailJS

- Implemented in `src/server/services/email.service.ts:1-132`.
- Primary and backup credentials are read from `EMAILJS_*` variables.
- Sends parent email, student name, subject, section, timestamp, and notes to EmailJS.
- Missing credentials are logged as warnings and return false rather than throwing.
- The caller does not await delivery or act on failure (`attendance.service.ts:120-142`).
- **Gap:** `EMAILJS_*` variables are absent from `.env.example` and `render.yaml`.

## 8.3 OneSignal

- Server-side push is implemented (`src/server/services/onesignal.service.ts:3-56`) and targets parent email as `external_id`.
- Browser OneSignal initialization is commented out (`src/App.tsx:17`, `46-86`).
- `react-onesignal` remains installed (`package.json:26`).
- The service worker imports the OneSignal SDK from CDN even though browser push is disabled.
- `OneSignalSDKWorker.js` is unused.
- External/unverified: whether any OneSignal subscriptions or aliases exist outside the checked-in client.

## 8.4 Gemini/Gmail/APP_URL

- `metadata.json:5` declares `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`.
- `.env.example:1-9` declares `GEMINI_API_KEY` and `APP_URL`.
- `.env.example:13-14` declares Gmail credentials.
- No Gemini, Gmail, APP_URL service, route, import, or runtime dependency is implemented.
- Both lockfiles retain a root `@types/nodemailer` entry even though Nodemailer is not used (`package-lock.json:25-34`; `bun.lock:22-31`).

Conclusion: Gemini/Gmail/APP_URL configuration and metadata are stale or aspirational, not implemented.

---

# 9. Security, privacy, and data integrity

## 9.1 Critical findings

| ID | Finding | Evidence | Impact |
|---|---|---|---|
| SEC-01 | No authentication/authorization middleware exists. | `router.ts:22-28`; all route files | All reads/writes are public. |
| SEC-02 | Caller-selected role self-provisioning. | `auth.service.ts:19-36`, `53-82`; `AuthPage.tsx:228-265` | Anyone can create/register as ADMIN. |
| SEC-03 | Passwords ignored; LRN is lookup-only. | `auth.service.ts:10-17`; `shared/types/auth.ts:16-35` | Account takeover through known identifiers. |
| SEC-04 | Tokens are unsigned Base64 JSON and never enforced. | `auth.service.ts:38-50`, `73-82`; no middleware consumes them | Tokens provide no real server security. |
| SEC-05 | Client turns failed non-OK logins into a local authenticated user with requested role. | `AuthContext.tsx:75-98` | Client-side admin role fabrication; misleading session state. |
| SEC-06 | Public PII directory. | `user.routes.ts:8-15`; `User` includes parent email/phone | Exposure of students/parents/guardians. |
| SEC-07 | Public attendance/location and excuse data. | `attendance.routes.ts:6-35`; `excuse.routes.ts:37-62` | Attendance and potentially medical/family evidence exposure. |
| SEC-08 | Offline sync can permanently discard failed operations. | `sync.routes.ts:134-154`; `sw.js:184-189` | Silent data loss. |
| SEC-09 | Production server bundle/source map exposed. | `package.json:8`; `server.ts:54-67` | Server implementation disclosure. |

## 9.2 High findings

- Wildcard CORS permits browser access from any origin (`server.ts:28-37`).
- No rate limiting exists on auth, user creation, sync, or notification-triggering mutations.
- No runtime schema validation layer exists for request bodies, enums, IDs, file sizes, or payloads.
- Geofence verification is fabricated (`attendance.service.ts:56-63`).
- Check-in ignores session status/time and enrollment (`attendance.service.ts:28-72`).
- Manual attendance accepts arbitrary statuses and session/student combinations (`attendance.routes.ts:58-76`).
- Justification submission/resolution lacks ownership/role checks (`attendance.service.ts:148-164`).
- Excuse status accepts arbitrary values (`excuse.routes.ts:64-74`).
- No tenant/school identifier exists in shared models (`shared/types/auth.ts`, `class.ts`).
- No audit trail records actor identity, reviewer identity, or mutation history.
- Service worker caches successful API GET responses, potentially retaining PII in Cache Storage (`sw.js:40-69`).
- Offline queue may retain credentials in IndexedDB (`AuthContext.tsx:67-106`; `sync.ts:118-135`).
- Parent emails and student names are sent to third-party EmailJS/OneSignal flows (`email.service.ts:41-54`; `onesignal.service.ts:26-36`).

## 9.3 Medium/operational privacy findings

- Internal error messages are returned to clients (`errorHandler.ts:13-24`; `sync.routes.ts:144-147`).
- Health endpoint exposes `NODE_ENV` (`router.ts:12-20`).
- Parent email/student name are logged by email/push services (`email.service.ts:56-58`, `116-118`; `onesignal.service.ts:47-49`).
- Third-party Google Fonts and Unsplash avatars are loaded at runtime (`src/index.css:1`; `Navbar.tsx:260-264`; `user.routes.ts:74-76`), disclosing IP/browser metadata and creating offline dependencies.
- No CSP, HSTS, X-Content-Type-Options, Referrer-Policy, or security-header middleware is present.
- No consent, retention policy, or data-minimization strategy is documented for geolocation/evidence/parent contact.

---

# 10. Correctness and quality findings

## 10.1 High-confidence defects

1. Authentication bypass/role self-provisioning (`auth.service.ts`).
2. Client failed-login fallback creates authenticated roles (`AuthContext.tsx:75-98`).
3. Failed offline operations are deleted (`sync.routes.ts`; `sw.js`).
4. Sync replay order is not guaranteed (`sync.ts` UUID key; IndexedDB key-order semantics; `sync.routes.ts`).
5. Memory fallback records can disappear after Supabase recovers (`store.ts`).
6. Geofence distance is hardcoded (`attendance.service.ts:56-63`).
7. `attendedCount` counts absences/excuses (`store.ts:529-561`).
8. Attendance statistics use inconsistent denominators (`store.ts:597-653`).
9. Deletes leave orphaned dependent records (`store.ts:179-195`, `286-302`).
10. Session lifecycle has no update/close/cancel/delete routes (`class.routes.ts:87-115`).
11. Offline class/session payloads include queue metadata in persisted objects (`sync.ts:28-62`; `class.service.ts`; `store.ts`).
12. Evidence images can exceed Express’ 100 KB JSON default (`server.ts:24-26`; `ExcuseRequestModal.tsx:50-86`).
13. Unknown API GETs can return SPA HTML with HTTP 200 (`server.ts:68-73`).
14. Non-HTML files, including service worker/manifest, are cached for one year (`server.ts:56-67`).

## 10.2 Functional bugs/incomplete behavior

- Dashboard hardcodes positive trends and plausible fallback rates.
- `RecentActivityList`, active-session display, and several callback props are unused.
- Navbar search input has no state/handler and does nothing (`Navbar.tsx:108-120`).
- Navbar notification bell is a hard-coded empty popover (`Navbar.tsx:131-190`).
- `useOnlineStatus` exists but Navbar duplicates online/offline logic and leaves the import unused (`Navbar.tsx:20`, `45-58`).
- `ClassesPage` computes debounced search but filters using immediate search (`ClassesPage.tsx:129-132`, `285-300`).
- “Select all” replaces selection with currently filtered students only (`ClassFormModal.tsx:231-237`).
- Add-user class enrollment can fail silently before a success toast (`AddUserModal.tsx:100-126`).
- Export calls have no user-facing error handling (`AttendancePage.tsx:54-70`).
- CSV fields are quoted but embedded quotes/newlines and spreadsheet formula injection are not mitigated (`SectionDetailModal.tsx:300-322`).
- Manual check-in modal can select any session/student pair without enrollment validation (`ManualCheckInModal.tsx:35-75`).
- Any excuse request is displayed as Excused regardless of status (`TakeAttendanceModal.tsx:470-477`).

## 10.3 Dead or low-value code

- `RecentActivityList` is unused.
- `DashboardPage.onNavigateToTab` is unused.
- Dashboard `activeSessions` is fetched but unused.
- `Navbar.activeTab` is unused.
- `Navbar` imports `useOnlineStatus` but does not use it.
- `ClassesPage.sessions` is assigned but not read.
- `SectionDetailModal` contains unused roster/analytics/quick-manual handlers/state.
- `AttendanceTable.onStatusChange` is unused.
- `ClassFormModal.currentUserRole/currentUserName` are unused.
- `AuthContext.switchRole` is unused outside the context.
- OneSignal client initialization is fully commented out.
- `public/OneSignalSDKWorker.js` is unused.
- `react-onesignal` remains installed despite no active browser integration.
- Gemini/Gmail/APP_URL declarations have no implementation.
- `SessionStatus` is declared but not exported (`shared/types/class.ts:28`).
- Shared `JustificationRequest`/`ResolveJustificationRequest` types are not used by route contracts (`shared/types/attendance.ts:42-50`).

---

# 11. Client architecture and state management

## 11.1 Organization

The client is organized feature-first:

```text
client/
  components/{common,layout,schedule}
  context/
  features/{auth,dashboard,events,attendance,users}
  hooks/
  utils/
```

Strengths:

- Related UI is grouped by capability.
- Shared domain types are centralized in `src/shared/types`.
- Common UI primitives are centralized.
- Large export libraries are dynamically imported.
- Vite chunks vendor code for React, Motion, and Lucide (`vite.config.ts:14-32`).

Weaknesses:

- There is no URL router, query cache, typed API client, or server-state abstraction.
- Pages fetch directly and own local state.
- Refresh is implemented via callback props, local optimistic state, and a custom `attendance-updated` window event.
- Features cross-import each other; e.g. Classes imports Users and Attendance modals.
- Several large files combine loading, state, validation, business rules, and rendering:
  - `ClassesPage.tsx` (854 lines)
  - `SectionDetailModal.tsx` (742 lines)
  - `ClassFormModal.tsx` (665 lines)
  - `TakeAttendanceModal.tsx` (615 lines)

## 11.2 Data fetching patterns

Verified broad-fetch/local-filter patterns:

- Class cards fetch all users to render rosters (`ClassCard.tsx:52-75`).
- Section detail fetches all users, sessions, and attendance, then filters (`SectionDetailModal.tsx:131-161`).
- Manual override fetches all sessions/users (`ManualCheckInModal.tsx:35-55`).
- Dashboard fetches all sessions and filters locally (`DashboardPage.tsx:53-71`).

There is no pagination, server-side filtering, request deduplication, or shared cache.

## 11.3 API response handling

- Most calls use `offlineCapableFetch`, but no typed endpoint module exists.
- Response handling is inconsistent: some check `response.ok`, some only catch, some silently ignore non-OK responses.
- The token exists in context/localStorage but is never attached to requests (`AuthContext.tsx:20-65`).
- `ScheduleModal` bypasses the offline transport and uses raw `fetch` (`ScheduleModal.tsx:41-62`).

## 11.4 Component contract drift

The following source-level incompatibilities were verified:

| Component | Declared interface | Problem |
|---|---|---|
| `Modal` | `title: string`; no `size` prop | `ScheduleModal` passes JSX title and `size="lg"` (`Modal.tsx:6-12`; `ScheduleModal.tsx:81-91`) |
| `Button` | variants do not include `tonal` | `ScheduleModal.tsx:121-127` |
| `Card` | no `variant`/`hoverable` props | `ClassCard.tsx:77-82` |
| `Badge` | variants do not include `success`/`primary` | Multiple callers |
| `AddUserModal` | no `defaultRole` prop | Multiple callers |

`npm run build` uses Vite/esbuild and does not run `tsc`; `npm run lint` does type checking. Therefore bundling can succeed while the type-check command reports contract drift.

## 11.5 Recommended client seams

A high-leverage target architecture would be:

```text
api/
  client.ts           // auth/credentials, errors, offline transport
  auth.ts
  classes.ts
  sessions.ts
  attendance.ts
  excuses.ts
  users.ts
features/
  <feature>/api.ts or queries.ts
  <feature>/components/
  <feature>/pages/
state/
  auth-context.tsx
  notification-context.tsx
  schedule-context.tsx
shared/
  types/
  utils/
```

Key deep modules to create:

1. **Authenticated API client module** — one interface for request/error/session handling; adapters for online fetch and offline queue where appropriate.
2. **Typed endpoint modules** — hide URL/payload duplication and return shared response types.
3. **Query/mutation cache** — normalize refresh behavior and eliminate window events.
4. **Permission policy module** — centralize role capabilities while keeping the server authoritative.
5. **Offline operation module** — queue only safe business operations, never credentials, with per-operation states and durable idempotency.

---

# 12. Server architecture assessment

## 12.1 Current dependency graph

```text
server.ts
 ├─ routes/router.ts
 │   ├─ auth.routes.ts ──── auth.service.ts ────── db/store.ts
 │   ├─ user.routes.ts ──── user.service.ts ────── db/store.ts
 │   ├─ class.routes.ts ─── class.service.ts ───── db/store.ts
 │   ├─ attendance.routes.ts → attendance.service.ts → db/store.ts
 │   │                                          ├→ email.service.ts
 │   │                                          └→ onesignal.service.ts
 │   ├─ excuse.routes.ts ───────────────────────────→ db/store.ts
 │   └─ sync.routes.ts ── services + db/store.ts
 ├─ db/store.ts (cleanup)
 ├─ middleware/errorHandler.ts
 └─ db/supabase.ts
```

## 12.2 Existing seams

- `dbStore` is a central persistence seam, though it is concrete and monolithic.
- `EmailService` and `OneSignalService` isolate third-party notification APIs.
- Domain services provide nominal route-to-domain seams.
- Shared types give client/server compile-time contracts.

## 12.3 Weak/missing seams

- No authentication principal interface.
- No authorization policy module.
- No repository interface; services import the concrete `dbStore` singleton.
- No notification port; attendance directly imports concrete services.
- No clock/ID generator abstraction; `Date.now()` and `Math.random()` are embedded.
- No runtime request schema boundary.
- No transaction/unit-of-work boundary.
- `DataStore` mixes persistence, fallback policy, roster rules, statistics, and cleanup (`store.ts:10-688`).
- Sync routes mix transport, dispatch, business execution, and idempotency.
- Excuse routes and user deletion reach directly into `dbStore`.
- Static service classes cannot be substituted for testing.

## 12.4 Recommended server seams

1. **Auth principal module:** verify credential/session and derive a trusted principal with role.
2. **Authorization policy module:** centralize student/instructor/admin/resource-ownership rules.
3. **Repository interface:** define operations for users/classes/sessions/attendance/excuses; provide Supabase and explicit test adapters.
4. **Outbox/reconciliation module:** make fallback/retry semantics explicit rather than silently mixing stores.
5. **Validation module:** parse all request shapes/enums/IDs/file sizes at the route edge.
6. **Notification port:** inject email/push adapters; add delivery state/retry/observability.
7. **Sync command handler:** exact route/method dispatch, durable idempotency, dependency ordering, per-item outcomes, and non-lossy retry semantics.

---

# 13. Build, CI, dependency, and deployment review

## 13.1 Build

- Build does not type check: `vite build && esbuild server.ts ...` (`package.json:8`).
- Server bundle and source map are emitted into the same `dist/` directory served statically (`package.json:8`; `server.ts:54-67`).
- `clean` removes `dist server.cjs`, but build never creates a root `server.cjs`; stale script confusion (`package.json:11`).
- `tsconfig.json` has `noEmit` but no `strict`, and `skipLibCheck` is true (`tsconfig.json:1-29`).
- `lint` is only type checking, not ESLint or style lint.

## 13.2 CI

- Matrix Node 20.x/22.x.
- Uses `npm ci`, runs `npm run lint`, then `npm run build` (`.github/workflows/ci.yml:26-33`).
- No tests, coverage, dependency audit, SAST, secret scanning, license check, Lighthouse, accessibility check, or preview deployment.
- Actions are floating `@v4` tags; no explicit workflow permissions.
- External/unverified: lockfile reported engine constraints suggest some Node 20 packages may require Node >=22, so the matrix should be validated in CI.

## 13.3 Lockfiles/dependencies

- Both `package-lock.json` and `bun.lock` exist without a `packageManager` field.
- Package manifest and lockfiles drift on `@types/nodemailer`.
- `xlsx@0.18.5` should be security-audited; no vulnerability scan was possible here.
- `react-onesignal` is unused in active client code.
- Package name/version are still generic.

## 13.4 Render deployment

- Build uses `npm install --include=dev`, not reproducible `npm ci` (`render.yaml:5`).
- Start uses `npm start` (`render.yaml:6`).
- Only `NODE_ENV=production` is declared (`render.yaml:7-9`).
- Required Supabase, EmailJS, and OneSignal secrets are not declared.
- Server hardcodes port 3000 rather than `process.env.PORT`; Render generally recommends `PORT` and says it usually detects alternate ports.
- Production mode depends on `NODE_ENV=production`; without it, Vite middleware is initialized instead of serving `dist`.
- One-year cache is applied to all non-HTML assets, including unhashed `/sw.js`, `/manifest.json`, and icons (`server.ts:56-67`).
- Unknown GET paths, including unknown API paths, fall through to `index.html` with HTTP 200 (`server.ts:68-73`).

## 13.5 Observability

Verified/observed:

- Console logging only.
- No request IDs, structured logs, metrics, tracing, audit events, delivery ledger, or graceful shutdown.
- Health endpoint is liveness-only.

---

# 14. UX, accessibility, and responsiveness

## 14.1 Visual design

- Material 3-inspired light/dark tokens and typography utilities are implemented (`src/index.css:21-163`).
- Dark mode follows `prefers-color-scheme`; no manual theme toggle exists (`index.css:14-18`, `188-192`).
- Rounded cards, gradients, glass-like surfaces, and Motion transitions are used consistently.

## 14.2 Responsive strengths

- Root layout uses fixed navbar, scrollable main area, and floating dock (`App.tsx:93-145`).
- Safe-area insets are honored (`App.tsx:108`; `FloatingDock.tsx:75-80`).
- Attendance switches from table to cards at smaller breakpoints (`AttendanceTable.tsx:106-320`).
- Class grids progress from one to three columns (`ClassesPage.tsx:768-781`).
- Modals use viewport-relative height and internal scroll (`Modal.tsx:61-80`).

## 14.3 Accessibility strengths

- `/` search shortcuts are implemented in Classes, Attendance, and Users.
- Navbar supports `/` and Ctrl/Cmd+K.
- Shared `Input` associates labels.
- Common buttons have visible focus rings.
- Modal supports Escape.
- Some meaningful images have alt text.

## 14.4 Accessibility issues

| Severity | Issue | Evidence |
|---|---|---|
| High | Page zoom disabled | `index.html:9` |
| High | Modals lack `role="dialog"`, `aria-modal`, labels, focus trap, initial focus, and focus restoration | `Modal.tsx:49-90` |
| Medium | Toasts are not live regions | `NotificationContext.tsx:44-82` |
| Medium | Icon-only buttons lack accessible names | Modal close, toast dismiss, bell/popover |
| Medium | Clickable `<div>` grade headers and student rows are not keyboard operable | `ClassesPage.tsx:640-644`; `ClassFormModal.tsx:572-611` |
| Medium | Auth mode/role controls do not use radio/tab semantics | `AuthPage.tsx:146-172`, `228-265` |
| Medium | No `prefers-reduced-motion` support despite pervasive animation | Source review |
| Medium | User table remains a horizontally scrolling table on mobile | `UserTable.tsx:97-174` |
| Medium | Global scrollbars are hidden | `index.css:4-13`, `175-182` |
| Medium | Scroll mask can clip content/focus near edges | `App.tsx:98-108` |
| Low | Navbar avatar alt may be undefined | `Navbar.tsx:265` |

## 14.5 Misleading UI text/behavior

- “Connected Securely” only means an HTTP health request succeeded (`App.tsx:168-201`; `AppLoading.tsx:121-132`).
- “Real-time” attendance is not backed by polling/WebSocket/SSE in the reviewed client.
- Academic term is hardcoded (`Navbar.tsx:125-129`).
- Evidence photos are described as deleted end-of-day, but the client has no deletion flow and the server only clears in-memory evidence (`ExcuseRequestModal.tsx:149-151`; `store.ts:678-685`).
- Offline queue responses say data is saved locally and will sync, but unsupported/failed work is later deleted (`sync.ts`; `sw.js`; `sync.routes.ts`).

---

# 15. Performance and scalability

## 15.1 Strengths

- Route-level lazy loading (`App.tsx:26-29`).
- Manual vendor chunks (`vite.config.ts:14-32`).
- Dynamic import of XLSX/PDF export code (`exportUtils.ts:3-89`).
- Mobile-first responsive layouts.

## 15.2 Risks

- Full-table reads for users, classes, sessions, attendance, and stats (`store.ts` broad selects).
- Browser-side filtering of full datasets in several features.
- One attendance request per student from `TakeAttendanceModal`, causing N+1-style request amplification (`TakeAttendanceModal.tsx:278-292`).
- Per-student stats fetch all records and all sessions/classes (`store.ts:597-653`).
- No pagination.
- No API cache headers at origin; only the service worker caches API responses.
- No compression middleware in the Express app.
- Runtime static cache grows without pruning inside a worker version.
- Google Fonts and Unsplash add third-party requests and offline fragility.
- Health polling has no `AbortController` timeout (`App.tsx:168-201`).
- Motion animations are pervasive without reduced-motion handling.

---

# 16. SEO and metadata

- HTML has language, title, theme colors, viewport, and manifest.
- No meta description, canonical URL, robots directives, Open Graph, Twitter card, or structured data (`index.html:1-25`).
- No `robots.txt` or `sitemap.xml`.
- The SPA is client-rendered without SSR/prerendering.
- Unknown routes return HTTP 200 HTML rather than a true 404 (`server.ts:68-73`).
- Package/metadata identity is stale: `react-example@0.0.0`, while `metadata.json` claims an unimplemented Gemini capability.

---

# 17. Prioritized remediation roadmap

## P0 — Do before exposing real users or real student data

1. **Add real authentication and server-side authorization.**
   - Verify a trusted principal on every `/api` request.
   - Enforce role and ownership checks for every route.
   - Remove client-only role gates as any form of security.
   - Use signed, expiring credentials or a proven auth provider.
   - Restrict privileged account creation to a trusted workflow.
2. **Remove deceptive local auth fallback.**
   - `AuthContext.login()` must never create an authenticated user from a failed response.
   - Treat server response as the only authentication authority.
3. **Fix offline data loss.**
   - Return non-2xx or explicit per-item failure semantics from `/api/sync`.
   - Have the service worker delete only successfully handled items.
   - Implement or stop queueing unsupported operations.
   - Preserve failed operations with retry/dead-letter states.
4. **Make offline ordering deterministic.**
   - Add a monotonic sequence or timestamp-based index and process dependencies in creation order.
   - Persist durable idempotency keys in the database.
5. **Remove public server bundle/source map.**
   - Separate client and server output directories or serve only client entry/assets.
   - Disable server source maps in production.
6. **Stop coupling service-worker installation to OneSignal CDN.**
   - Remove the top-level CDN `importScripts` until browser push is actively implemented.
7. **Consume `process.env.PORT`.**
   - Update `server.ts` to `process.env.PORT || 3000`.
8. **Raise or replace the evidence upload path.**
   - Either configure a bounded larger JSON limit with validation, or use multipart upload/object storage.
   - Validate MIME, size, and dimensions before storing.

## P1 — Correctness, durability, and privacy

9. **Make persistence failure semantics explicit.**
   - Never acknowledge a write that only exists in memory.
   - Separate durable storage from explicit local fallback/reconciliation state.
10. **Commit schema/migrations/RLS.**
    - Define tables, constraints, indexes, foreign keys, cascade policy, and RLS.
    - Add a migration check to CI.
11. **Implement real geofencing.**
    - Validate session status/time, enrollment, coordinate ranges, radius, and server-computed distance.
12. **Fix attendance counts/stats.**
    - Define eligible sessions and student enrollment sets.
    - Recalculate counts from records or use transactional counters.
    - Make empty rates explicitly unavailable.
13. **Add runtime validation and typed error handling.**
    - Validate all body/query/path inputs and enums.
    - Use 400/403/404/409/413/422 appropriately.
    - Hide internal error details.
14. **Protect PII.**
    - Restrict user/attendance/excuse reads.
    - Avoid caching sensitive API responses.
    - Remove PII from logs.
    - Define retention/consent policies.
15. **Add session lifecycle.**
    - Provide update/complete/cancel/delete routes and enforce instructor ownership.
16. **Fix cache headers.**
    - `no-cache` for service worker/manifest/unhashed files.
    - Long-lived immutable caching only for hashed assets.
17. **Return JSON 404 for unknown API paths.**

## P2 — Maintainability, quality, and UX

18. Introduce a typed API client and endpoint modules.
19. Replace ad hoc refresh events with a query/mutation cache.
20. Add tests: API authz, data-store fallback, sync failure/order, attendance transitions, component contracts, offline outbox.
21. Fix component prop drift and add stricter TypeScript checks.
22. Add ESLint/Prettier as appropriate; keep `lint` meaningfully different from type check.
23. Choose one package manager; remove stale lock entries; add engines and `.nvmrc`.
24. Add Lighthouse/PWA budgets, axe checks, dependency scanning, and pinned CI actions.
25. Make offline states explicit in UI: pending, synced, failed, retry, discard.
26. Move schedules to server-backed storage or clearly mark local-only behavior.
27. Add modal semantics/focus management and `aria-live` toasts.
28. Allow zoom and support `prefers-reduced-motion`.
29. Make navbar search and notification bell functional or remove them.
30. Show pending/rejected excuses distinctly; require review before saving an all-present roster.

## P3 — Product polish

31. Add manifest scope/id/language/categories/shortcuts/screenshots and real maskable icons.
32. Add meta description/canonical/Open Graph/Twitter/JSON-LD, robots, sitemap.
33. Self-host/subset fonts and serve local default avatars.
34. Add cache eviction, compression, request timeouts, and structured logging.
35. Complete or remove OneSignal/Gemini/Gmail integrations.
36. Rename package and update version/metadata.

---

# 18. Verification limitations

The following could not be executed in this environment because native binaries failed to load required shared libraries:

- `npm ci`
- `npm run lint`
- `npm run build`
- `npm audit`
- Git commands
- Runtime server/browser tests
- Lighthouse/PWA installability audit
- Service-worker cache behavior test

Therefore, runtime claims are limited to source-level findings plus documented framework/platform semantics. In particular:

- Supabase schema/RLS and secrets are external/unverified.
- Render’s actual port detection in the deployed environment is external/unverified.
- Browser-specific service-worker behavior was not tested.
- Dependency vulnerability status was not checked.
- Exact current type-check failure count was not measured.

External checks used for platform claims:

- Express/body-parser documentation confirms the default JSON body limit is 100 KB and documents body-parser error status fields.
- Render documentation recommends binding to `PORT`, says the default expected port is 10000, and states that alternate ports are usually detected.
- MDN/Supabase documentation confirms Cache `addAll` install/precache behavior and PostgREST unknown-column insert errors (`PGRST204`).
- MDN confirms IndexedDB object-store records are sorted by key, which is relevant to the random UUID sync queue order.

---

# 19. Bottom line

AttendEase already has a broad feature set and a promising offline architecture, but its current trust model is unsafe for real student data. The highest-leverage next step is not visual redesign; it is establishing a verified server-side identity/authorization seam, making persistence and sync outcomes explicit, and then stabilizing the client’s API/offline modules around those guarantees.
