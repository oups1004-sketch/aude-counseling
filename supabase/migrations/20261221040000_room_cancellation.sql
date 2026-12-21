alter table public.member_preview_items
 add column cancelled_at timestamptz,
 add column cancel_reason text check (length(cancel_reason)<=320);
grant select(cancelled_at,cancel_reason) on public.member_preview_items to service_role;

create or replace view public.aude_request_queue with (security_invoker=true) as
 select i.id,i.client_id,i.sent_at,i.body,m.name,m.case_no,m.linked_case,
 case when i.cancelled_at is not null then '취소'
 else coalesce(i.review_state,case when not i.seen then '신규' when c.data->>'sourceRequest'=i.id::text then '등록' else '확인' end) end as state
 from public.member_preview_items i join public.aude_members m on m.id=i.client_id
 left join public.counseling_requests c on c.id=m.linked_case
 where i.kind='request' and i.sender='client' and (i.purge_at is null or i.purge_at>now());

create function public.aude_guard_cancelled() returns trigger language plpgsql set search_path='' as $$
begin
 if old.cancelled_at is not null and new.review_state is distinct from old.review_state then
  raise exception 'Request already cancelled';
 end if;
 return new;
end $$;
revoke all on function public.aude_guard_cancelled() from public,anon,authenticated;
create trigger aude_guard_cancelled before update of review_state on public.member_preview_items
for each row execute function public.aude_guard_cancelled();

create function public.aude_cancel_application(member_key uuid,request_key uuid,reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare linked uuid;
begin
 select linked_case into strict linked from public.aude_members where id=member_key and withdrawn_at is null for update;
 update public.member_preview_items set cancelled_at=now(),cancel_reason=reason,seen=true,review_state=null
 where client_id=member_key and id=request_key and kind='request' and sender='client'
 and cancelled_at is null and (review_state is null or review_state='보류')
 and (purge_at is null or purge_at>now())
 and not exists(select from public.counseling_requests where id=linked and data->>'sourceRequest'=request_key::text);
 return found;
end $$;
revoke all on function public.aude_cancel_application(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.aude_cancel_application(uuid,uuid,text) to service_role;
notify pgrst,'reload schema';

create function public.aude_booking_message(member_key uuid,booking_key uuid,expected_version int,message text)
returns boolean language plpgsql security definer set search_path='' as $$
declare linked uuid; token text;
begin
 select linked_case into strict linked from public.aude_members where id=member_key and withdrawn_at is null for update;
 select booking_key::text||'/'||(data->>'startAt') into token from public.counseling_requests
 where id=booking_key and data->>'type'='aude-appointment' and data->>'clientId'=linked::text
 and data->>'status'='예약' and data->>'archived' is distinct from 'true'
 and data->>'version'=expected_version::text and (data->>'startAt')::timestamptz>now() for update;
 if token is null then return false; end if;
 if not exists(select from public.member_preview_items where client_id=member_key and kind='chat' and details->>'cancelBooking'=token) then
 insert into public.member_preview_items(id,client_id,kind,sender,body,details)
 values(gen_random_uuid(),member_key,'chat','client',message,jsonb_build_object('cancelBooking',token));
 end if;
 return true;
end $$;
revoke all on function public.aude_booking_message(uuid,uuid,int,text) from public,anon,authenticated;
grant execute on function public.aude_booking_message(uuid,uuid,int,text) to service_role;
notify pgrst,'reload schema';
