alter table public.aude_members add column if not exists withdrawn_at timestamptz;
grant select(withdrawn_at),update(withdrawn_at) on public.aude_members to service_role;

-- A charged assessment and its actual record are committed together.
create or replace function public.aude_register_assessment(case_id uuid,snapshot jsonb,record jsonb,charge jsonb)
returns void language plpgsql set search_path='' as $$
declare current_data jsonb; key uuid;
begin
 key:=(record->>'id')::uuid;
 select data into strict current_data from public.counseling_requests where id=case_id for update;
 if current_data->>'adminManagedClient' is distinct from 'true' then raise exception 'Invalid case'; end if;
 if exists(select 1 from jsonb_array_elements(coalesce(current_data->'assessments','[]')) a where a->>'id'=key::text) then return; end if;
 if current_data is distinct from snapshot then raise exception 'Case changed; retry'; end if;
 if jsonb_array_length(coalesce(current_data->'assessments','[]'))>=200 then raise exception 'Assessment limit'; end if;
 if charge is not null and charge<>'null'::jsonb then
   if charge->>'type' is distinct from 'aude-charge' or charge->>'clientId' is distinct from case_id::text or charge->>'creationNonce' is distinct from key::text or (charge->>'amount')::numeric is distinct from (record->>'price')::numeric or (charge->>'amount')::numeric<=0 then raise exception 'Invalid charge'; end if;
   insert into public.counseling_requests(id,data) values(key,charge);
 elsif (record->>'price')::numeric<>0 then raise exception 'Invalid free assessment'; end if;
 update public.counseling_requests set data=jsonb_set(current_data,'{assessments}',jsonb_build_array(record)||coalesce(current_data->'assessments','[]')) where id=case_id;
end $$;
revoke all on function public.aude_register_assessment(uuid,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.aude_register_assessment(uuid,jsonb,jsonb,jsonb) to service_role;
