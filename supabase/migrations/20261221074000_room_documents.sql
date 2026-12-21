-- Serialize manual and automatic requests for the same member.
create function public.aude_issue_session(member_key uuid, packet_key uuid, template jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.aude_members where id=member_key and linked_case is not null and withdrawn_at is null for update;
 if not found or template->>'key' is distinct from 'session' or template->>'sign' is distinct from 'true' then raise exception 'Invalid session request'; end if;
 if exists(select from public.aude_form_packets where client_id=member_key and cancelled_at is null and docs @> '[{"key":"session"}]') then return false; end if;
 insert into public.aude_form_packets(id,client_id,docs,titles) values(packet_key,member_key,jsonb_build_array(template),template->>'title');
 return true;
end $$;

create function public.aude_review_with_session(member_key uuid,request_key uuid,decision text,template jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare linked uuid; item public.member_preview_items%rowtype;
begin
 perform 1 from public.aude_members where id=member_key and withdrawn_at is null for update;
 if not found then raise exception 'Invalid member'; end if;
 select id,details,review_state,cancelled_at,body into strict item.id,item.details,item.review_state,item.cancelled_at,item.body
 from public.member_preview_items where id=request_key and client_id=member_key and kind='request' and sender='client' for update;
 if item.cancelled_at is not null then raise exception 'Cancelled'; end if;
 linked:=public.aude_review_request(member_key,request_key,decision);
 if decision='등록' and coalesce(item.review_state,'') not in ('등록','접수')
 and coalesce(item.details->'docs'->0->>'key',case when item.body like '개인상담%' then 'counseling' end)='counseling' then
 perform public.aude_issue_session(member_key,gen_random_uuid(),template);
 end if;
 return linked;
end $$;

create function public.aude_copy_region() returns trigger language plpgsql security definer set search_path='' as $$
declare area text;
begin
 area:=new.details->>'region';
 if new.kind='request' and new.sender='client' and length(area) between 1 and 40
 and new.details#>>'{receipt,answers,privacy:consent,0}'='동의' then
 update public.aude_members set region=area where id=new.client_id and withdrawn_at is null;
 end if;
 return new;
end $$;
create trigger aude_copy_region after insert on public.member_preview_items for each row execute function public.aude_copy_region();
revoke all on function public.aude_copy_region() from public,anon,authenticated;
revoke all on function public.aude_issue_session(uuid,uuid,jsonb),public.aude_review_with_session(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.aude_issue_session(uuid,uuid,jsonb),public.aude_review_with_session(uuid,uuid,text,jsonb) to service_role;
notify pgrst,'reload schema';
