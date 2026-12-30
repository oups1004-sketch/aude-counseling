create or replace function public.aude_save_client_details(client_key uuid, expected_data jsonb, next_data jsonb, next_status text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if client_key is null or expected_data is null or jsonb_typeof(next_data) is distinct from 'object'
    or next_status is null or next_status not in ('진행','종결')
    or next_data->>'adminManagedClient' is distinct from 'true'
    or next_data->>'admissionStatus' is distinct from '확정'
    or next_data->>'type' is distinct from expected_data->>'type'
  then return false; end if;
  update public.counseling_requests c
  set data=next_data, status=next_status
  where c.id=client_key and c.data=expected_data
    and c.data->>'adminManagedClient'='true'
    and c.data->>'admissionStatus'='확정'
    and coalesce(c.data->>'type','') not in ('admin-client','site-settings','tat-session','rorschach-record','aude-appointment','aude-charge','aude-expense','aude-test-stock');
  return found;
end;
$$;
revoke all on function public.aude_save_client_details(uuid,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function public.aude_save_client_details(uuid,jsonb,jsonb,text) to service_role;
notify pgrst,'reload schema';