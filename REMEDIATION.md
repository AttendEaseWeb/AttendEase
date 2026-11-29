# AttendEase Remediation and Production Handoff

**Date:** 2026-11-29  
**Branch:** `fix/security-pwa-hardening`  
**Pull request:** <https://github.com/AttendEaseWeb/AttendEase/pull/2>  
**Related analysis:** [`PROJECT_ANALYSIS.md`](./PROJECT_ANALYSIS.md)

This document records what was fixed, what was verified, and what remains for the project owner. It is meant to be used as a merge/deployment checklist.

---

## 1. Deployment state

- **Repository:** `https://github.com/AttendEaseWeb/AttendEase.git`
- **Working branch:** `fix/security-pwa-hardening`
- **Base branch:** `main`
- **Pull request:** [#2](https://github.com/AttendEaseWeb/AttendEase/pull/2)
- **CI:** passing at the time of documentation.
- **Render service:** `srv-d9ne6knqj5pc73emr29g`
- **Live URL:** <https://attendease-nusg.onrender.com/>
- **Important:** the fixes deploy only after the PR is merged into `main`.

---

## 2. What was fixed

### 2.1 PWA and offline reliability

- Rewrote the service worker:
  - removed the blocking OneSignal CDN import;
  - precaches the built Vite HTML/JS/CSS shell;
  - avoids caching PII-heavy API responses;
  - safely removes obsolete caches;
  - retains failed sync operations instead of deleting the whole queue.
- Reworked the offline queue:
  - only allow-listed replayable operations are queued;
  - queue order is monotonic;
  - login/register payloads are never stored offline;
  - unsupported offline operations fail honestly instead of returning fake success.
- Moved sync metadata outside persisted payloads so `__syncId` and `__timestamp` no longer leak into Supabase inserts.
- Updated `/api/sync` to use exact route matching and per-operation success/failure results.

### 2.2 Auth safety

- Removed local role switching.
- Restored one-click quick login and fake local login fallback only for testing, gated by `VITE_ENABLE_DEMO_LOGINS=true` and `VITE_ENABLE_FAKE_LOGIN_FALLBACK=true`.
- Stopped automatic account creation during login.
- Blocked public self-registration for `INSTRUCTOR` and `ADMIN`.
- Blocked `/api/sync` from minting privileged roles.

> **Not complete:** this is not full authentication. Real server-side authentication and authorization are still required.

### 2.3 API and data integrity

- Added typed HTTP errors and safer production error messages.
- Added runtime validation for attendance, class, session, user, excuse, and justification inputs.
- Added real server-side Haversine geofence distance calculation.
- Added active-session and enrollment checks for attendance.
- Fixed attendance counts so absences and excused records no longer count as attended.
- Fixed attendance statistics denominators for student, JHS, and SHS rates.
- Added JSON 404s for unknown API routes.
- Reduced internal error detail exposure in production.

### 2.4 Deployment, security, and build

- Server now uses `process.env.PORT`.
- Added graceful shutdown.
- Added security headers.
- Replaced wildcard CORS with same-origin plus `CORS_ALLOWED_ORIGINS`.
- Increased JSON body limit to support evidence photos.
- Moved the server bundle outside the publicly served `dist/` directory.
- Removed production server source-map exposure.
- Added cache-control rules for hashed assets, service worker, manifest, and HTML.
- Standardized on Node 22 and npm.
- Added `.nvmrc` and Node engine requirements.
- Removed the stale `bun.lock`.
- Added missing React type dependencies.
- Updated Express to `4.22.3`.
- Fixed package metadata and removed stale Gemini/Gmail configuration.
- Updated CI to run type checking, client build, server build, and dependency audit.
- Added `.gitignore` coverage for `dist-server/`.

### 2.5 Accessibility and UI quality

- Added modal dialog semantics and focus trapping.
- Added focus restoration after modal close.
- Added accessible close labels.
- Added live-region behavior to toast notifications.
- Added navigation landmark and current-page indication to the floating dock.
- Restored pinch-zoom in the viewport.
- Added `prefers-reduced-motion` support.
- Corrected attendance table column counts.
- Replaced fake dashboard fallback values with honest metrics.
- Fixed invalid component prop contracts for `Modal`, `Button`, `Card`, `Badge`, and `AddUserModal`.
- Fixed invalid-date formatting behavior.

---

## 3. Verification performed

| Check | Result |
|---|---|
| `npm ci` | Passed |
| `tsc --noEmit` | Passed |
| `vite build` | Passed |
| `esbuild` server bundle | Passed |
| Production server smoke test | `/api/health` returned HTTP 200 with security headers |
| CI on PR #2 | Passing |
| `npm audit` | All fixable advisories resolved; `xlsx@0.18.5` remains the only known high-severity dependency issue and has no upstream npm fix |
| Lighthouse warm run | Performance 100, Accessibility 86, Best Practices 100, SEO 82 |
| Render logs | Observed Supabase connectivity falling back to in-memory storage |
| Supabase project | `oizcqembqtpdecnchkav`, `ACTIVE_HEALTHY`; `select 1` succeeds |
| Website → Supabase | Correct API URL and enabled publishable key reached Supabase; initial schema is applied, but the deployed `main` app must be updated/restarted to use it |
| Schema migration | `supabase/migrations/20261129220000_attendease_initial_schema.sql` creates `users`, `class_sections`, `class_sessions`, `attendance_records`, and `excuses`; `supabase/migrations/20261129223500_attendease_normalize_jsonb_inputs.sql` accepts legacy JSON-string inputs |

---

## 4. Owner action required

### 4.1 Review and merge PR #2

The live site still runs the previous `main` deployment. These fixes do not deploy until PR #2 is reviewed and merged.

**PR:** <https://github.com/AttendEaseWeb/AttendEase/pull/2>

After merging, watch the Render deployment and the public monitor.

---

### 4.2 Implement real authentication and authorization

This is the largest remaining blocker. The app still lacks genuine server-side authentication and authorization.

Choose and configure an auth model, for example Supabase Auth, Auth.js, Clerk, Firebase Auth, or a custom JWT/session system.

Required:

- real login with hashed passwords or provider-managed identities;
- signed expiring session tokens or provider sessions;
- auth middleware on every protected API route;
- server-side role enforcement;
- ownership checks for classes, sessions, attendance, excuses, and justifications;
- audit logging;
- reviewer/approver identity;
- secure logout/session revocation;
- migration or removal of existing demo/test accounts.

Set `REGISTRATION_SECRET` in Render if provisioning trusted instructor/admin accounts through the protected registration path.

---

### 4.3 Fix Supabase configuration, schema, and RLS

The Supabase URL and public key reach the project. The initial application schema is now committed in `supabase/migrations/` and applied to `oizcqembqtpdecnchkav`. It includes exact app-compatible camelCase columns, foreign keys, uniqueness/check constraints, JSONB arrays/objects, excuse persistence, indexes, and cascade behavior for deleted classes/sessions/students. `excuses` now has a repository method and uses `public.excuses` when Supabase is configured.

A transactional schema check inserted and read a user, class, session, attendance record, and excuse in every table, verified JSONB values, and rolled back without leaving test rows. Legacy JSON-string inputs are normalized to native JSONB. The in-memory store remains only a network/offline fallback; it is not durable.

Still required before production:

- deploy/restart the updated app and verify application-level `POST`/`GET` plus restart persistence against real Supabase credentials;
- replace the current public-key, no-auth model with real server-side authentication;
- use a server-only secret/service-role key for trusted backend access, not `VITE_SUPABASE_ANON_KEY`;
- **enable Row Level Security on all five tables and add least-privilege policies**; currently Supabase reports `rls_disabled_in_public` for every table. Do not enable RLS without also adding working policies;
- review cascade behavior for sensitive records, add a seed strategy if needed, and configure backups.

**Security warning:** RLS is disabled on `public.users`, `public.class_sections`, `public.class_sessions`, `public.attendance_records`, and `public.excuses`. Anyone with the public/publishable key may be able to read or modify data. The migration does not auto-enable RLS. Owner action required after choosing the auth model; possible starting point, not a complete policy set:

```sql
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.excuses ENABLE ROW LEVEL SECURITY;
```

Then add explicit policies for the trusted backend and intended `authenticated` users.

---

### 4.4 Set required secrets in Render

No secret values were set during remediation.

Add these in the Render dashboard:

#### Core Supabase

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` only if introducing a trusted server-side data layer

#### Registration / privileged provisioning

- `REGISTRATION_SECRET`

#### EmailJS primary

- `EMAILJS_SERVICE_ID`
- `EMAILJS_TEMPLATE_ID`
- `EMAILJS_PUBLIC_KEY`
- `EMAILJS_PRIVATE_KEY`

#### EmailJS backup

- `EMAILJS_SERVICE_ID_BACKUP`
- `EMAILJS_TEMPLATE_ID_BACKUP`
- `EMAILJS_PUBLIC_KEY_BACKUP`
- `EMAILJS_PRIVATE_KEY_BACKUP`

#### OneSignal, if push is intentionally enabled

- `VITE_ONESIGNAL_APP_ID`
- `ONESIGNAL_REST_API_KEY`

Do not paste secret values into chat or source control.

---

### 4.5 Non-secret environment already set

The following were configured through Render:

- `NODE_VERSION=22`
- `CORS_ALLOWED_ORIGINS=https://attendease-nusg.onrender.com`
- `JSON_BODY_LIMIT=8mb`
- `DISABLE_HMR=false`
- `VITE_ENABLE_DEMO_LOGINS=true` while testing; set it to `false` in production

---

### 4.6 Update Render service settings

After merging, verify or update:

- health check path: `/api/health`;
- build command: `npm ci --include=dev && npm run build`;
- start command: `npm start`;
- Node version: 22;
- auto-deploy branch: `main`.

The repository contains `render.yaml`, but the existing service may not be Blueprint-managed. You may need to adopt it or update the dashboard manually.

---

### 4.7 Move sensitive evidence uploads out of JSON/memory

Excuse evidence photos are currently Base64 in JSON and, with the new schema, stored in `public.excuses."evidenceDataUrl"`; in-memory mode remains a fallback.

Choose and configure persistent storage, for example:

- Supabase Storage;
- S3/R2;
- a database-backed storage design;
- another object storage provider.

Also define:

- allowed file types;
- maximum file size;
- malware handling;
- access control;
- retention period;
- deletion policy;
- parent/student consent.

---

### 4.8 Handle privacy and compliance

Because the app stores student and parent contact information, attendance, geolocation, and potentially medical/family evidence, the owner must decide:

- privacy policy;
- consent;
- data retention;
- parental access;
- deletion workflows;
- third-party processor approval for EmailJS/OneSignal/Supabase;
- incident response;
- audit requirements.

---

### 4.9 Decide the future of external integrations

These were stale or incomplete:

- Gemini;
- Gmail;
- OneSignal;
- EmailJS.

For each one, either:

- implement it fully;
- document it;
- or remove remaining code/env references.

If OneSignal is reintroduced, register the correct worker and test subscription identity handling. Never expose the REST key client-side.

---

### 4.10 Replace or isolate `xlsx`

`xlsx@0.18.5` has known high-severity advisories with no npm fix.

Options:

- move to a maintained XLSX library;
- vendor a patched SheetJS build;
- remove XLSX export and keep CSV/PDF;
- or accept the risk explicitly with input isolation.

---

### 4.11 Test production data and roles after deployment

After merging:

1. create a real student account;
2. provision an instructor/admin securely;
3. create classes and rosters;
4. test attendance capture;
5. test geofenced check-in;
6. test offline attendance replay;
7. test excuse submission/approval;
8. test parent notifications;
9. verify Supabase persistence after restart;
10. verify no public endpoint can mutate data without a trusted identity.

---

## 5. Monitoring

A recurring public monitor checks every 30 minutes:

- `/api/health`;
- `/`;
- `/manifest.json`;
- `/sw.js`;
- `/dist/server.cjs` exposure.

It reports state transitions rather than repeated noise. The current old deployment may be an unhealthy baseline until PR #2 is merged and deployed.
