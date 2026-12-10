# Deploy

Render `buildCommand=npm ci --include=dev && npm run build`, `startCommand=npm start`, `NODE_ENV=production`, `NODE_VERSION=22`. Full `npm run build` **verified on Render** (deploy `dep-dca21rbbc2fs73e10ib0` `live`, Build successful, not Termux rolldown). `npm start` `node dist-server/server.cjs`, `/api/health` 200 `{"status":"ok"}`.

## Required env (names; never print values)
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_TOKEN_SECRET`, `NODE_ENV=production`. Render has names `SUPABASE_URL`,`SUPABASE_SERVICE_ROLE_KEY`,`AUTH_TOKEN_SECRET`,`SUPABASE_URL`,`NODE_VERSION`; `NODE_ENV=production` confirmed logs `[Server] Running in production mode`; values not printed. `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Production refuses start without `SUPABASE_SERVICE_ROLE_KEY`. `AUTH_ENFORCE=false` ignored in production. No `REGISTRATION_SECRET`. Server no anon fallback.

## Supabase migrations
Applied live: `attendease_initial_schema`, `attendease_normalize_jsonb_inputs`, `local_first_applied_ops`, `applied_ops_class_id`, `attendease_enable_rls`, `applied_ops_entity_payload`. RLS on all `public` tables; `pg_policies=[]` default-deny + revoke; backend `service_role`. `excuse-photos` private 5MB jpeg/png/webp. (Applied `20261205120000_applied_ops_entity_payload`.)

## Verified live
tsc, `npm test`, `npm audit`, Supabase RLS + `applied_ops` payload columns + `excuse-photos`, seed. Render **verified**: workspace `tea-d94uv9pkh4rs73fq7rq0`, service `srv-d9ne6knqj5pc73emr29g`, PR #10 merged, deploy live, `/api/health` 200. Env names listed; values not printed; no env changed.

## Rollback
`VITE_LOCAL_FIRST=false` (local-first off; legacy `sync-queue`+`/api/sync`+service worker). `AUTH_ENFORCE=false` non-production only. Prior Render deploy rollback. Revert PR.
