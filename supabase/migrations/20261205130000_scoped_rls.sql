-- Scoped least-privilege RLS for `authenticated`. Backend service_role unaffected.
-- users.id (text) == auth.uid()::text for Supabase-Auth users. role from server app_metadata.
-- NOT applied here; apply only after approval. No destructive ops.
begin;

-- helper: admin?
create or replace function public.attendease_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->'app_metadata'->>'role','') = 'ADMIN'
$$;
revoke all on function public.attendease_is_admin from public, anon, authenticated;
grant execute on function public.attendease_is_admin to authenticated, service_role;

-- users: own row + admin
drop policy if exists users_select_own_or_admin on public.users;
create policy users_select_own_or_admin on public.users for select to authenticated
using (id = auth.uid()::text or public.attendease_is_admin());

-- applied_ops: own + own-class instructor + admin (mirrors /api/sync/v2/pull)
drop policy if exists applied_ops_select_scoped on public.applied_ops;
create policy applied_ops_select_scoped on public.applied_ops for select to authenticated
using (
  user_id = auth.uid()::text
  or public.attendease_is_admin()
  or (
    coalesce(auth.jwt()->'app_metadata'->>'role','') = 'INSTRUCTOR'
    and class_id is not null
    and exists (select 1 from public.class_sections c where c.id = applied_ops.class_id and c."instructorId" = auth.uid()::text)
  )
);

-- class_sections: read enrolled / own-class instructor / admin; write own instructor / admin
drop policy if exists class_sections_read_scoped on public.class_sections;
create policy class_sections_read_scoped on public.class_sections for select to authenticated
using (
  public.attendease_is_admin()
  or "instructorId" = auth.uid()::text
  or "enrolledStudentIds" @> to_jsonb(auth.uid()::text)
);
drop policy if exists class_sections_write_own_instructor on public.class_sections;
create policy class_sections_write_own_instructor on public.class_sections for all to authenticated
using (public.attendease_is_admin() or "instructorId" = auth.uid()::text)
with check (public.attendease_is_admin() or "instructorId" = auth.uid()::text);

-- class_sessions: scope via class
drop policy if exists class_sessions_scoped on public.class_sessions;
create policy class_sessions_scoped on public.class_sessions for select to authenticated
using (exists (select 1 from public.class_sections c where c.id = class_sessions."classId"
  and (public.attendease_is_admin() or c."instructorId"=auth.uid()::text or c."enrolledStudentIds" @> to_jsonb(auth.uid()::text))));

-- attendance_records: student own; own-class instructor; admin (read); write own-class instructor/admin
drop policy if exists attendance_read_scoped on public.attendance_records;
create policy attendance_read_scoped on public.attendance_records for select to authenticated
using (public.attendease_is_admin() or "studentId" = auth.uid()::text
  or exists (select 1 from public.class_sessions s join public.class_sections c on c.id=s."classId"
    where s.id = attendance_records."sessionId" and c."instructorId"=auth.uid()::text));
drop policy if exists attendance_write_privileged on public.attendance_records;
create policy attendance_write_privileged on public.attendance_records for all to authenticated
using (public.attendease_is_admin() or exists (select 1 from public.class_sessions s join public.class_sections c on c.id=s."classId"
  where s.id=attendance_records."sessionId" and c."instructorId"=auth.uid()::text))
with check (public.attendease_is_admin() or exists (select 1 from public.class_sessions s join public.class_sections c on c.id=s."classId"
  where s.id=attendance_records."sessionId" and c."instructorId"=auth.uid()::text));

-- excuses: self / own-class instructor / admin
drop policy if exists excuses_scoped on public.excuses;
create policy excuses_scoped on public.excuses for select to authenticated
using (public.attendease_is_admin() or "studentId"=auth.uid()::text
  or exists (select 1 from public.class_sections c where c.id=excuses."classId" and c."instructorId"=auth.uid()::text));

commit;
