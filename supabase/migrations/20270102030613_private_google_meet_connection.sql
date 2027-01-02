create table public.aude_meet_connection (
  id text primary key check (id = 'default'),
  encrypted_config text not null,
  revision uuid not null,
  updated_at timestamptz not null default now()
);
alter table public.aude_meet_connection enable row level security;
revoke all on table public.aude_meet_connection from public, anon, authenticated;
grant select, insert, update, delete on table public.aude_meet_connection to service_role;
