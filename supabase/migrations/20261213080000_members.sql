create table public.aude_members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 40),
  phone text not null check (phone ~ '^010[0-9]{8}$'),
  password_digest text not null,
  preview boolean not null,
  verified_at timestamptz,
  age_confirmed_at timestamptz not null,
  created_at timestamptz not null default now(),
  session_hash text unique,
  session_until timestamptz,
  unique (preview, phone),
  check (preview or verified_at is not null)
);
alter table public.aude_members enable row level security;
revoke all on public.aude_members from public, anon, authenticated;
grant select, insert, update, delete on public.aude_members to service_role;
