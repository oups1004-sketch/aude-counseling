create or replace function public.aude_hide_appointment(p_id uuid, p_version integer, p_charge_version integer)
returns text language plpgsql security invoker set search_path = '' as $$
declare
 a jsonb;
 c jsonb;
 person jsonb;
 cid uuid;
 stamp timestamptz := now();
begin
 select data into a from public.counseling_requests where id=p_id for update;
 if a->>'type' is distinct from 'aude-appointment' or a ? 'deletedAt'
    or p_version is null or (a->>'version')::integer is distinct from p_version then return 'changed'; end if;
 select data into person from public.counseling_requests where id=(a->>'clientId')::uuid for update;
 if person is null then return 'changed'; end if;
 if exists (select 1 from jsonb_array_elements(person->'sessions') s
   where s->>'appointmentId'=p_id::text or (a->>'kind'='개인상담' and
    (s->>'sessionNo')::numeric=(a->>'sessionNo')::numeric)) then return 'session'; end if;
 cid:=nullif(a->>'chargeId','')::uuid;
 if a->>'examOrder' is not null or jsonb_array_length(a->'assessmentKeys')>0
 or exists (select 1 from jsonb_array_elements(person->'assessments') t
 where t->>'appointmentId'=p_id::text or t->>'chargeId'=cid::text)
 or exists (select 1 from public.aude_form_packets where client_id::text=(a->>'clientId')
 and (docs::text like '%'||p_id::text||'%' or receipt::text like '%'||p_id::text||'%'))
 then return 'linked'; end if;
 if exists (select 1 from public.aude_cancel_inbox where target_id::text=p_id::text and resolved_at is null)
 then return 'request'; end if;
 if jsonb_array_length(a->'payments')>0 or a ? 'payapp' or jsonb_array_length(a->'attachments')>0 then return 'history'; end if;
 if cid is not null then
  select data into c from public.counseling_requests where id=cid for update;
  if c->>'type' is distinct from 'aude-charge' or c ? 'deletedAt'
    or c->>'clientId' is distinct from a->>'clientId' or p_charge_version is null
    or (c->>'version')::integer is distinct from p_charge_version then return 'changed'; end if;
  if exists (select 1 from public.counseling_requests where id<>p_id and data->>'chargeId'=cid::text) then return 'linked'; end if;
  if exists(select 1 from jsonb_array_elements(c->'payments') p where
      p->'voided' is distinct from 'true'::jsonb or p->>'direction' is distinct from 'receipt'
      or p->>'provider' is not null or coalesce(p->>'method','') not in ('카드결제','상담자 이성민 계좌','아우데 사업자 계좌')) or jsonb_array_length(c->'attachments')>0
    or (c ? 'payapp' and coalesce(c#>>'{payapp,state}','') not in ('cancelled','rejected'))
    or exists(select 1 from public.aude_payapp_intents where charge_id=cid and state not in ('cancelled','rejected'))
    then return 'history'; end if;
  update public.counseling_requests set data=c||jsonb_build_object('deletedAt',stamp,'archived',true,'version',p_charge_version+1) where id=cid;
 end if;
 update public.counseling_requests set data=a||jsonb_build_object('deletedAt',stamp,'archived',true,'version',p_version+1) where id=p_id;
 return 'ok';
end $$;
revoke all on function public.aude_hide_appointment(uuid,integer,integer) from public,anon,authenticated;
grant execute on function public.aude_hide_appointment(uuid,integer,integer) to service_role;

