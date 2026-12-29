alter table public.member_preview_items add column if not exists intake_closed_at timestamptz;
create or replace view public.aude_active_intake with (security_invoker=true) as
select q.id,q.client_id,q.sent_at,q.body,q.state,q.linked_case,
 case when q.body like '개인상담%' then 'counseling' else 'assessment' end as service
from public.aude_request_queue q join public.member_preview_items i on i.id=q.id
left join public.counseling_requests c on c.id=q.linked_case
where i.intake_closed_at is null and (
 q.state in ('신규','확인','보류') or
 (q.state in ('등록','확정','접수') and (
 case when q.body like '개인상담%' then coalesce(c.data->>'clientStatus',c.status::text,'') <> '종결'
 else not exists(select 1 from public.counseling_requests a where a.data->>'type'='aude-appointment' and a.data->>'clientId'=q.linked_case::text and a.data->>'kind'='해석상담' and a.data->>'status'='완료' and coalesce(a.data->>'archived','false')<>'true' and a.created_at>=q.sent_at) end)));
revoke all on public.aude_active_intake from public,anon,authenticated;
grant select on public.aude_active_intake to service_role;
create or replace function public.aude_check_intake() returns trigger language plpgsql set search_path='' as $$
begin
 if new.kind='request' and new.sender='client' then
  perform 1 from public.aude_members where id=new.client_id for update;
  if exists(select 1 from public.aude_active_intake where client_id=new.client_id and service=case when new.body like '개인상담%' then 'counseling' else 'assessment' end) then
   raise exception 'aude_intake_open' using errcode='23505';
  end if;
 end if;
 return new;
end $$;
revoke all on function public.aude_check_intake() from public,anon,authenticated;
drop trigger if exists aude_check_intake on public.member_preview_items;
create trigger aude_check_intake before insert on public.member_preview_items for each row execute function public.aude_check_intake();
create table if not exists public.aude_cancel_inbox(
 id uuid primary key default gen_random_uuid(), member_id uuid not null references public.aude_members(id) on delete cascade,
 target_id uuid not null, target_type text not null check (target_type in ('appointment','application')),
 requested_at timestamptz not null default now(), resolved_at timestamptz);
alter table public.aude_cancel_inbox enable row level security;
revoke all on public.aude_cancel_inbox from public,anon,authenticated;
grant select,insert,update on public.aude_cancel_inbox to service_role;
create unique index if not exists aude_open_cancellation on public.aude_cancel_inbox(member_id,target_id) where resolved_at is null;
notify pgrst,'reload schema';
create or replace function public.aude_resolve_cancel(ticket uuid,accept boolean)
returns boolean language plpgsql set search_path='' as $$
declare r public.aude_cancel_inbox%rowtype;
begin
 select * into r from public.aude_cancel_inbox where id=ticket and resolved_at is null for update;
 if not found then return false; end if;
 if accept and r.target_type='application' then
  update public.member_preview_items set intake_closed_at=now() where client_id=r.member_id and id=r.target_id and kind='request' and intake_closed_at is null;
  if not found then return false; end if;
 end if;
 if accept and r.target_type='appointment' and exists(select 1 from public.counseling_requests where id=r.target_id and data->>'status'='예약' and coalesce(data->>'archived','false')<>'true') then return false; end if;
 update public.aude_cancel_inbox set resolved_at=now() where id=ticket;
 return true;
end $$;
revoke all on function public.aude_resolve_cancel(uuid,boolean) from public,anon,authenticated;
grant execute on function public.aude_resolve_cancel(uuid,boolean) to service_role;