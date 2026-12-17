create table public.aude_form_versions(
 key text not null, rev int not null check(rev>0), doc jsonb not null,
 created_at timestamptz not null default now(), primary key(key,rev));
create table public.aude_form_packets(
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.aude_members(id) on delete cascade,
 created_at timestamptz not null default now(), titles text not null,
 docs jsonb not null, receipt jsonb, signed_at timestamptz,
 check ((signed_at is null)=(receipt is null)));
create index on public.aude_form_packets(client_id,created_at desc);
alter table public.aude_form_versions enable row level security;
alter table public.aude_form_packets enable row level security;
revoke all on public.aude_form_versions, public.aude_form_packets from public,anon,authenticated,service_role;
grant select,insert on public.aude_form_versions,public.aude_form_packets to service_role;
grant update(receipt,signed_at) on public.aude_form_packets to service_role;
create function public.aude_lock_packet() returns trigger language plpgsql set search_path='' as $$
begin
 if old.receipt is not null or new.docs is distinct from old.docs or new.client_id<>old.client_id or new.id<>old.id or new.created_at<>old.created_at or new.titles<>old.titles then raise exception 'immutable packet'; end if;
 return new;
end $$;
create trigger aude_lock_receipt before update on public.aude_form_packets for each row execute function public.aude_lock_packet();
revoke execute on function public.aude_lock_packet() from public,anon,authenticated;
create view public.aude_form_current with (security_invoker=true) as
 select distinct on(key) key,rev,doc from public.aude_form_versions order by key,rev desc;
revoke all on public.aude_form_current from public,anon,authenticated;
grant select on public.aude_form_current to service_role;
