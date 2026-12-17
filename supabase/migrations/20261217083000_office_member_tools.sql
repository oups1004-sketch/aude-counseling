alter table public.aude_members add column region text check(length(region)<=40),
 add column linked_case uuid unique references public.counseling_requests(id) on delete set null;
alter table public.aude_form_packets add column cancelled_at timestamptz,
 add column delivery text, add constraint no_signed_cancellation check(signed_at is null or cancelled_at is null);
grant update(cancelled_at,delivery) on public.aude_form_packets to service_role;
create table public.aude_signin_windows(k text primary key, since timestamptz not null default now(), attempts integer not null default 1);
alter table public.aude_signin_windows enable row level security;
revoke all on public.aude_signin_windows from public,anon,authenticated;
grant select,insert,update,delete on public.aude_signin_windows to service_role;
create function public.aude_signin_attempt(tag text) returns boolean language plpgsql set search_path='' as $$
declare n integer;
begin
 delete from public.aude_signin_windows where since<now()-interval '10 minutes';
 insert into public.aude_signin_windows as w(k) values(tag) on conflict(k) do update set attempts=w.attempts+1 returning attempts into n;
 return n<=10;
end $$;
revoke execute on function public.aude_signin_attempt(text) from public,anon,authenticated;
grant execute on function public.aude_signin_attempt(text) to service_role;
create view public.aude_member_progress with (security_invoker=true) as
select m.id, case when r.data->>'clientStatus' in ('종결','휴식') then r.data->>'clientStatus'
 when jsonb_array_length(case when jsonb_typeof(r.data->'sessions')='array' then r.data->'sessions' else '[]'::jsonb end)>0 then '상담 중'
 when exists(select 1 from public.member_preview_items i where i.client_id=m.id and i.kind='booking' and i.details->>'start'>to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS')) then '예약 확정'
 when m.linked_case is not null then '접수 확정'
 when exists(select 1 from public.member_preview_items i where i.client_id=m.id and i.kind='request') then '신청' else '가입' end as stage
from public.aude_members m left join public.counseling_requests r on r.id=m.linked_case;
revoke all on public.aude_member_progress from public,anon,authenticated;
grant select on public.aude_member_progress to service_role;
