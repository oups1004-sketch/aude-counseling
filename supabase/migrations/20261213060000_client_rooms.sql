create table public.office_rooms (
  client_id uuid primary key references public.counseling_requests(id) on delete cascade,
  invitation text unique,
  session_hash text unique,
  expires_at timestamptz not null,
  check (invitation is null or session_hash is null)
);
create table public.office_messages (
  id uuid primary key,
  client_id uuid not null references public.office_rooms(client_id) on delete cascade,
  sent_at timestamptz not null default now(),
  sender text not null check (sender in ('client','office')),
  body text not null check (char_length(body) between 1 and 1500),
  seen boolean not null default false
);
create index office_messages_thread on public.office_messages(client_id,sent_at desc,id desc);
create index office_messages_unseen on public.office_messages(client_id) where sender='client' and not seen;
alter table public.office_rooms enable row level security;
alter table public.office_messages enable row level security;
revoke all on public.office_rooms, public.office_messages from public, anon, authenticated;
grant select, insert, update on public.office_rooms, public.office_messages to service_role;
