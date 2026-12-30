create or replace function public.aude_finish_cancellation(
 appointment_id uuid, appointment_data jsonb, appointment_version integer,
 charge_id uuid, charge_data jsonb, charge_version integer
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 old_pay jsonb;
 new_pay jsonb:=coalesce(charge_data->'payments','[]'::jsonb);
 refund jsonb;
 available bigint;
 result jsonb;
begin
 if coalesce(appointment_data->>'status','') not in ('취소','불참') or charge_data->>'archived' is distinct from 'true' then raise exception 'Invalid cancellation'; end if;
 perform id from public.counseling_requests where id=(appointment_data->>'clientId')::uuid for update;
 perform id from public.counseling_requests where id=appointment_id and data->>'status'='예약' and (data->>'version')::int=appointment_version for update;
 if not found then raise exception 'Stale appointment'; end if;
 if charge_version is not null then
  select coalesce(data->'payments','[]'::jsonb) into strict old_pay from public.counseling_requests where id=charge_id and (data->>'version')::int=charge_version for update;
  if new_pay is distinct from old_pay then
   refund:=new_pay->-1;
   select coalesce(sum(case when p->>'direction'='receipt' then 1 else -1 end * (p->>'amount')::bigint),0) into available from jsonb_array_elements(old_pay) p where not coalesce((p->>'voided')::boolean,false);
   if new_pay-(-1) is distinct from old_pay or refund->>'direction' is distinct from 'refund' or refund->>'id' is null or coalesce((refund->>'amount')::bigint,0) not between 1 and available or exists(select from jsonb_array_elements(old_pay) p where p->>'id'=refund->>'id') then raise exception 'Invalid refund'; end if;
   update public.counseling_requests set data=jsonb_set(data,'{payments}',new_pay) where id=charge_id;
  end if;
 elsif new_pay <> '[]'::jsonb then raise exception 'Missing receipt';
 end if;
 result:=public.save_aude_appointment(appointment_id,appointment_data,appointment_version,charge_id,charge_data,charge_version);
 update public.aude_cancel_inbox set resolved_at=now() where target_type='appointment' and target_id=appointment_id and resolved_at is null;
 return result;
end $$;
revoke all on function public.aude_finish_cancellation(uuid,jsonb,integer,uuid,jsonb,integer) from public,anon,authenticated;
grant execute on function public.aude_finish_cancellation(uuid,jsonb,integer,uuid,jsonb,integer) to service_role;
notify pgrst,'reload schema';