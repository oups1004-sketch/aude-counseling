alter table public.aude_members add column notify_via text check(notify_via in ('email','sms','kakao')), add column room_signal uuid not null default gen_random_uuid();
create index if not exists aude_chat_order on public.member_preview_items(client_id,kind,sent_at desc);
create view public.aude_threads with (security_invoker=true) as
select m.id,m.name,m.case_no,m.preview,m.linked_case,
 coalesce(c.sent_at,r.sent_at) as updated_at,left(c.body,70) as last_body,
 (select count(*) from public.member_preview_items i where i.client_id=m.id and i.kind='chat' and i.sender='client' and not i.seen) as unread
from public.aude_members m
join lateral(select sent_at from public.member_preview_items where client_id=m.id and kind='request' order by sent_at desc limit 1) r on true
left join lateral(select sent_at,body from public.member_preview_items where client_id=m.id and kind='chat' order by sent_at desc,id desc limit 1)c on true;
revoke all on public.aude_threads from public,anon,authenticated;
grant select on public.aude_threads to service_role;
create function public.aude_signal_chat() returns trigger language plpgsql security definer set search_path='' as $$
declare topic uuid;
begin
 select room_signal into topic from public.aude_members where id=new.client_id;
 if topic is not null then perform realtime.send('{}'::jsonb,'refresh','aude-'||topic::text,false); end if;
 return new;
exception when others then return new;
end $$;
revoke all on function public.aude_signal_chat() from public,anon,authenticated;
create trigger aude_signal_chat after insert on public.member_preview_items for each row when(new.kind='chat') execute function public.aude_signal_chat();
create function public.aude_first_consent(case_id uuid, doc jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare mid uuid; pid uuid;
begin
 select id into mid from public.aude_members where linked_case=case_id for update;
 if mid is null or exists(select 1 from public.aude_form_packets where client_id=mid and cancelled_at is null and docs @> '[{"key":"session"}]'::jsonb) then return null; end if;
 insert into public.aude_form_packets(client_id,titles,docs,delivery) values(mid,doc->>'title',jsonb_build_array(doc),'내 상담실 등록') returning id into pid;
 return pid;
end $$;
revoke all on function public.aude_first_consent(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.aude_first_consent(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
