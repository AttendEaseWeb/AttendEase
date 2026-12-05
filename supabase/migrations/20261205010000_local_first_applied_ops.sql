-- Local-first: durable applied opIds + per-role incremental cursor.
-- NOT applied remotely.

begin;

create table if not exists public.applied_ops (
  op_id text primary key,
  user_id text not null,
  entity_type text not null,
  entity_id text not null,
  applied_at timestamptz not null default now(),
  result text not null check (result in ('applied','rejected','duplicate')),
  reason text
);

create index if not exists applied_ops_user_idx on public.applied_ops(user_id);
create index if not exists applied_ops_entity_idx on public.applied_ops(entity_type, entity_id);

alter table public.applied_ops enable row level security;
revoke all on public.applied_ops from anon, authenticated;

commit;
