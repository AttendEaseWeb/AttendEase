# Blockers / unverified

Local-first + Phase 0 are partial. See `docs/local-first-design.md`.

## Done this pass (not claiming beyond evidence)
- **Service key:** `SUPABASE_SERVICE_ROLE_KEY` in local `.env` + Render; `supabase.ts` uses `SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY`, never `VITE_*`. Verified `service key loaded: true`, not printed. 
- **applied_ops:** remote table + `class_id`; read-back through **app `supabase` client** (`applied_ops read-back via app supabase true`, insert/readback `applied`, cleanup delete). 
- **RLS:** applied `attendease_enable_rls` remote. `pg_policies` = `[]` (default-deny; no policies); `pg_class` `rls_enabled=true` on `users`,`class_sections`,`class_sessions`,`attendance_records`,`excuses`,`applied_ops`. service_role bypasses. App re-verified afterward. 
- **excuse-photos:** private bucket `excuse-photos` (5MB, jpeg/png/webp, no public). test upload + read-back + delete via service key (`excuse-photos upload/read-back/cleanup true`). 
- **Password verification:** `AuthService.login` `supabase.auth.signInWithPassword`; `password` required; Supabase `access_token`/HMAC signed expiring; `requireAuth` `supabase.auth.getUser` + server-side role (`app_metadata.role`/`profile.role`). 
- **Seeded demo users:** `scripts/seed-demo-users.ts` real Supabase Auth `email_confirm` + `users` (`password123` default `DEMO_USER_PASSWORD`; not printed). `VITE_ENABLE_DEMO_LOGINS=false`, `VITE_ENABLE_FAKE_LOGIN_FALLBACK=false` default + `render.yaml false`. Fake login unsigned rejected; no server access. 
- **No self-registration instructor/admin:** `/api/auth/register` `role!==STUDENT`→403 + `AuthService`. 
- **Excuse photo reference:** `POST /api/excuses/photo` size/type (`5MB`, jpeg/png/webp), `ownerId=req.user.id`, private `excuse-photos`, reference only; `uploadExcusePhoto` retrying; separate upload. 
- **`applied_ops` read-back app service-role.** 

## Blocked / still unverified
- **Supabase Auth email provider may need enabling**; if `supabase.auth.admin.createUser`/`signInWithPassword` fails, enable email provider. Not proven sign-up/login end-to-end. 
- **`VITE_LOCAL_FIRST` not wired as the sole DB/fetch path; legacy `sync-queue` + `/api/sync` + service-worker legacy + `fetch` remain.** Requirement "remove legacy /api/sync + sync-queue" conflicts with explicit "old path must work when flag off." Under local-first legacy is skipped; not removed. 
- `VITE_LOCAL_FIRST` not verified end-to-end in a browser; not every read goes through repository. 
- **Per-role incremental cursor pull** code implemented (`applied_ops` scope) but **not verified against real scoped service-role data**; `changes` are `applied_ops` rows, not full entity snapshots. 
- `applied_ops` `memoryApplied` fallback remains; service-role `applied_ops` read-back verified separately but not via `appliedOps.markOp→hasAppliedOp` in one run. 
- Full role/ownership checks not on **every** `/api` route (e.g. `user.routes`, `excuse.routes`, `sync` legacy). 
- `applied_ops`/`appliedOps` not used to reconstruct entity state. 
- `excuse-photos` rendering needs signed-URL retrieval; reference-only sync not end-to-end UI verified. 
- Service worker under localFirst no PII cache; legacy off-path `/api/classes|sessions` still cached. 
- `applied_ops` test row `readback-test` may exist remotely. 
