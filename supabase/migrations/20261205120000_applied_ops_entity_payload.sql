-- applied_ops entity-level reconstruction: store op payload + kind + hlc + entity.
alter table public.applied_ops add column if not exists payload jsonb;
alter table public.applied_ops add column if not exists kind text;
alter table public.applied_ops add column if not exists hlc jsonb;
alter table public.applied_ops add column if not exists entity jsonb;
