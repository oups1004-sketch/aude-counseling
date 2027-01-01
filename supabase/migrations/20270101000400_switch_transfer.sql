create or replace function public.aude_transfer_cleared(items jsonb) returns boolean
language sql immutable set search_path='' as $$
 select not exists(
  select from jsonb_array_elements(items) p where
   p->>'provider' is not null or coalesce(p->>'method','') not in ('상담자 이성민 계좌','아우데 사업자 계좌','카드결제')
   or not coalesce(
    (p->>'direction'='receipt' and p->'voided'='true'::jsonb)
    or (p->'switched'='true'::jsonb and p->>'method'<>'카드결제' and p->>'direction' in ('receipt','refund')
     and p->'voided' is distinct from 'true'::jsonb
     and (select count(*) from jsonb_array_elements(items) q where q->'switched'='true'::jsonb
      and q->>'method'=p->>'method' and q->>'amount'=p->>'amount'
      and ((p->>'direction'='receipt' and q->>'direction'='refund' and q->>'receiptId'=p->>'id')
        or (p->>'direction'='refund' and q->>'direction'='receipt' and p->>'receiptId'=q->>'id')))=1),false))
$$;
revoke all on function public.aude_transfer_cleared(jsonb) from public,anon,authenticated;
grant execute on function public.aude_transfer_cleared(jsonb) to service_role;
do $$
declare src text; needle text; replacement text; name text;
begin
 foreach name in array array['aude_payapp_begin','aude_payapp_feedback'] loop
 select pg_get_functiondef(oid) into strict src from pg_proc where pronamespace='public'::regnamespace and proname=name;
 if name='aude_payapp_begin' then
 needle:='jsonb_array_length(coalesce(c.data->''payments'',''[]''::jsonb))<>0';
 replacement:='not public.aude_transfer_cleared(coalesce(c.data->''payments'',''[]''::jsonb))';
 else
 needle:='jsonb_array_length(payments)=0';
 replacement:='public.aude_transfer_cleared(payments)';
 end if;
 if strpos(src,needle)=0 then raise exception 'Unexpected payment function'; end if;
 execute replace(src,needle,replacement);
 end loop;
end $$;
