create or replace function public.aude_admit_member(member_key uuid, request_key uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 m public.aude_members%rowtype;
 r public.member_preview_items%rowtype;
 new_case uuid;
begin
 select * into strict m from public.aude_members where id=member_key for update;
 if m.linked_case is not null then return m.linked_case; end if;
 select * into strict r from public.member_preview_items
 where id=request_key and client_id=m.id and kind='request' and sender='client'
 and (purge_at is null or purge_at>now()) for update;
 insert into public.counseling_requests(status,data) values ('진행',jsonb_build_object(
 'type','member-case','adminManagedClient',true,'admissionStatus','확정',
 'clientStatus','진행','clientName',m.name,'clientContact',coalesce(m.email,m.phone),
 'clientCode','C-'||m.case_no,'service',left(r.body,120),'reason',left(r.details->>'reason',1000),
 'ageGroup',r.details->>'age','startedAt',(now() at time zone 'Asia/Seoul')::date,
 'sourceRequest',r.id,'preview',m.preview)) returning id into new_case;
 update public.aude_members set linked_case=new_case where id=m.id;
 update public.member_preview_items set seen=true,purge_at=null where id=r.id;
 return new_case;
end $$;
revoke all on function public.aude_admit_member(uuid,uuid) from public,anon,authenticated;
grant execute on function public.aude_admit_member(uuid,uuid) to service_role;
create or replace view public.aude_latest_application with (security_invoker=true) as
 select distinct on (client_id) client_id,id,body,sent_at from public.member_preview_items
 where kind='request' and sender='client' and (purge_at is null or purge_at>now()) order by client_id,sent_at desc,id desc;
revoke all on public.aude_latest_application from public,anon,authenticated;
grant select on public.aude_latest_application to service_role;
notify pgrst,'reload schema';
