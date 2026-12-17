alter table public.member_preview_items add column review_state text check (review_state in ('보류','거절','등록','접수'));
grant select(review_state),update(review_state) on public.member_preview_items to service_role;
create view public.aude_request_queue with (security_invoker=true) as
 select i.id,i.client_id,i.sent_at,i.body,m.name,m.case_no,m.linked_case,
 coalesce(i.review_state,case when not i.seen then '신규' when c.data->>'sourceRequest'=i.id::text then '등록' else '확인' end) as state
 from public.member_preview_items i join public.aude_members m on m.id=i.client_id
 left join public.counseling_requests c on c.id=m.linked_case
 where i.kind='request' and i.sender='client' and (i.purge_at is null or i.purge_at>now());
revoke all on public.aude_request_queue from public,anon,authenticated;
grant select on public.aude_request_queue to service_role;
create function public.aude_review_request(member_key uuid,request_key uuid,decision text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 current_case uuid;
 current_state text;
begin
 select linked_case into strict current_case from public.aude_members where id=member_key for update;
 select review_state into strict current_state from public.member_preview_items
 where client_id=member_key and id=request_key and kind='request' and sender='client' and (purge_at is null or purge_at>now()) for update;
 if current_state in ('등록','접수') then
   if decision='등록' then return current_case; end if;
   raise exception 'Already admitted';
 end if;
 if decision='등록' then
   if current_case is null then
     current_case:=public.aude_admit_member(member_key,request_key);
   else decision:='접수'; end if;
 elsif decision is null or decision not in ('보류','거절') then raise exception 'Invalid decision'; end if;
 update public.member_preview_items set seen=true,review_state=decision,
 purge_at=case when decision in ('등록','접수') then null else purge_at end where id=request_key;
 return current_case;
end $$;
revoke all on function public.aude_review_request(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.aude_review_request(uuid,uuid,text) to service_role;
notify pgrst,'reload schema';
