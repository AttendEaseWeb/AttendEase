-- Add role check to class_sections + attendance write policies; fix search_path; revoke exec.
-- NOT applied; ask first.
begin;

create or replace function public.attendease_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->'app_metadata'->>'role','') = 'ADMIN'
$$;
revoke all on function public.attendease_is_admin() from public, anon, authenticated;
grant execute on function public.attendease_is_admin() to authenticated, service_role;
revoke execute on function public.attendease_is_admin() from anon, public;

create or replace function public.attendease_is_instructor_or_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid()::text and u.role in ('INSTRUCTOR','ADMIN')
  )
$$;
revoke all on function public.attendease_is_instructor_or_admin() from public, anon, authenticated;
grant execute on function public.attendease_is_instructor_or_admin() to authenticated, service_role;
revoke execute on function public.attendease_is_instructor_or_admin() from anon, public;

drop policy if exists class_sections_write_own_instructor on public.class_sections;
create policy class_sections_write_own_instructor on public.class_sections for all to authenticated
using (public.attendease_is_admin() or (public.attendease_is_instructor_or_admin() and "instructorId" = auth.uid()::text))
with check (public.attendease_is_admin() or (public.attendease_is_instructor_or_admin() and "instructorId" = auth.uid()::text));

drop policy if exists attendance_write_privileged on public.attendance_records;
create policy attendance_write_privileged on public.attendance_records for all to authenticated
using (
  public.attendease_is_admin()
  or (public.attendease_is_instructor_or_admin()
      and exists (select 1 from public.class_sessions s join public.class_sections c on c.id=s."classId"
                  where s.id=attendance_records."sessionId" and c."instructorId"=auth.uid()::text))
)
with check (
  public.attendease_is_admin()
  or (public.attendease_is_instructor_or_admin()
      and exists (select 1 from public.class_sessions s join public.class_sections c on c.id=s."classId"
                  where s.id=attendance_records."sessionId" and c."instructorId"=auth.uid()::text))
);

commit;
