-- Only a verified PayApp feedback write may complete an office refund.
create or replace function public.aude_refund_context() returns trigger
language plpgsql security invoker set search_path='' as $$
declare
 ctx jsonb:=old.data->'refundRequest';
 item jsonb:=new.data->'payments'->-1;
begin
 if current_setting('aude.payapp_write',true) is distinct from 'on'
 or ctx is null or item->>'direction' is distinct from 'refund'
 or item->>'provider' is distinct from 'payapp'
 or item->>'receiptId' is distinct from ctx->>'intent'
 or item->>'amount' is distinct from ctx->>'amount'
 or (new.data->'payments')-(-1) is distinct from old.data->'payments'
 then return new; end if;
 item:=item||jsonb_build_object('refundReason',ctx->>'reason','basis',ctx->>'basis');
 new.data:=jsonb_set(new.data-'refundRequest','{payments,-1}',item);
 if ctx->>'status' in ('취소','불참') then
  begin
   update public.counseling_requests set data=data||jsonb_build_object(
    'status',ctx->>'status','version',(data->>'version')::int+1,'updatedAt',now())
   where id=(ctx->>'visit')::uuid and data->>'type'='aude-appointment'
   and data->>'status'='예약' and data->>'chargeId'=new.id::text
   and data->>'clientId'=old.data->>'clientId' and not(data ? 'deletedAt')
   and data->>'version'=ctx->>'version';
   if found then
    update public.aude_cancel_inbox set resolved_at=now() where target_type='appointment'
     and target_id=(ctx->>'visit')::uuid and resolved_at is null;
    new.data:=new.data||jsonb_build_object('archived',true,'archiveSource','appointment');
   else new.data:=new.data||'{"checkVisit":true}'::jsonb; end if;
  exception when others then
   new.data:=new.data||'{"checkVisit":true}'::jsonb;
  end;
 end if;
 return new;
end $$;
revoke all on function public.aude_refund_context() from public,anon,authenticated;
create trigger aude_refund_context before update on public.counseling_requests
 for each row when (old.data->>'type'='aude-charge' and old.data ? 'refundRequest')
 execute function public.aude_refund_context();
