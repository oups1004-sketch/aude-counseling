create table public.aude_preview_visits(
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.aude_members(id) on delete cascade,
 case_id uuid not null references public.counseling_requests(id) on delete cascade,
 charge_id uuid not null unique default gen_random_uuid(),
 session_no int not null check(session_no>0),
 starts_at timestamptz not null,
 paid_on date not null,
 refunded_at timestamptz,
 amount int not null check(amount>0),
 memo text not null,
 unique(member_id, starts_at)
);
alter table public.aude_preview_visits enable row level security;
revoke all on public.aude_preview_visits from public,anon,authenticated;
grant select on public.aude_preview_visits to service_role;
notify pgrst,'reload schema';