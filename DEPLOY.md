# Deploy

Render `buildCommand=npm ci --include=dev && npm run build`, `startCommand=npm start`, `NODE_ENV=production`, `NODE_VERSION=22`. Full `npm run build` verified on Render/CI (not Termux rolldown).

## Required env (names; never print values)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_TOKEN_SECRET`, `NODE_ENV=production`. `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Production refuses start without `SUPABASE_SERVICE_ROLE_KEY`. `AUTH_ENFORCE=false` ignored in production. No `REGISTRATION_SECRET`. Server no anon fallback.

## Supabase migrations
Applied live: `attendease_initial_schema`, `attendease_normalize_jsonb_inputs`, `local_first_applied_ops`, `applied_ops_class_id`, `attendease_enable_rls`, `applied_ops_entity_payload`. RLS on all `public` tables; `pg_policies=[]` default-deny + revoke; backend `service_role`. `excuse-photos` private 5MB jpeg/png/webp. (Applied `20261205120000_applied_ops_entity_payload`.)

## Verified live
tsc, `npm test`, `npm audit`, Supabase RLS + `applied_ops` payload columns + `excuse-photos`, seed. Render env/deploy not verified here.

## Rollback
`VITE_LOCAL_FIRST=false` (local-first off; legacy `sync-queue`+`/api/sync`+service worker). `AUTH_ENFORCE=false` non-production only. Prior Render deploy rollback. Revert PR.
