-- Phase 0 (3): enable RLS on all tables, least-privilege.
-- NOT applied remotely. Requires owner + SUPABASE_SERVICE_ROLE_KEY on backend.
-- Backend uses service role (bypasses RLS). Clients get NO anon access.
-- Full Supabase-Auth UID policies require linking users.id -> auth.uid(); not
-- assumed here. This migration denies anon/authenticated by default.

begin;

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

commit;
