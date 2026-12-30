-- Payment requests stay disabled at both application and relay until controlled verification.
begin;
create table public.aude_payapp_intents (
 id uuid primary key,
 charge_id uuid not null unique references public.counseling_requests(id) on delete restrict,
 member_id uuid not null,
 nonce text not null check (nonce ~ '^[0-9a-f]{64}$'),
 amount integer not null check (amount between 1000 and 1000000000),
 state text not null check (state in ('sending','requested','unknown','rejected','cancelled','paid','partial','refunded','review')),
 mul_no text unique check (mul_no ~ '^[0-9]{1,30}$'),
 pay_url text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.aude_payapp_events (
 intent_id uuid not null references public.aude_payapp_intents(id) on delete restrict,
 event_kind text not null,
 provider_no text not null,
 amount integer not null,
 event_date date,
 received_at timestamptz not null default now(),
 primary key(intent_id,event_kind,provider_no)
);
alter table public.aude_payapp_intents enable row level security;
alter table public.aude_payapp_events enable row level security;
revoke all on public.aude_payapp_intents,public.aude_payapp_events from public,anon,authenticated;
grant select,insert,update on public.aude_payapp_intents to service_role;
grant select,insert on public.aude_payapp_events to service_role;

-- The same lock/version boundary protects existing manual writes and appointment RPCs.
-- Once a provider intent exists, its financial facts cannot be overwritten by manual forms.
create function public.aude_payapp_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.data->>'type'='aude-charge' and old.data->'payapp' is not null
    and coalesce(current_setting('aude.payapp_write',true),'') <> 'on' then
  if tg_op='DELETE' then raise exception 'PayApp transaction history must be preserved'; end if;
  if new.data->'payapp' is distinct from old.data->'payapp'
     or new.data->'payments' is distinct from old.data->'payments'
     or new.data->'amount' is distinct from old.data->'amount'
     or new.data->'clientId' is distinct from old.data->'clientId'
     or new.data->'type' is distinct from old.data->'type'
     or (old.data->'payapp'->>'state' in ('sending','requested','unknown','review')
         and new.data->'archived' is distinct from old.data->'archived') then
   raise exception 'PayApp transaction requires provider confirmation';
  end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger aude_payapp_guard before update or delete on public.counseling_requests
for each row execute function public.aude_payapp_guard();
revoke all on function public.aude_payapp_guard() from public,anon,authenticated;

create function public.aude_payapp_begin(p_charge uuid,p_version integer,p_id uuid,p_nonce text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.counseling_requests%rowtype; m public.aude_members%rowtype; n integer;
begin
 select * into c from public.counseling_requests where id=p_charge for update;
 if c.id is null or c.data->>'type' is distinct from 'aude-charge'
 or (c.data->>'version')::integer is distinct from p_version
 or coalesce((c.data->>'archived')::boolean,false)
 or c.data->'payapp' is not null
 or jsonb_array_length(coalesce(c.data->'payments','[]'::jsonb))<>0
 then raise exception 'Charge unavailable'; end if;
 n:=(c.data->>'amount')::integer;
 if n is null or n<1000 or n>1000000000 then raise exception 'Invalid amount'; end if;
 select * into m from public.aude_members
 where linked_case=(c.data->>'clientId')::uuid and withdrawn_at is null
 and preview=false and phone_verified_at is not null and phone ~ '^010[0-9]{8}$'
 for share;
 if m.id is null then raise exception 'Verified member required'; end if;
 insert into public.aude_payapp_intents(id,charge_id,member_id,nonce,amount,state)
 values(p_id,p_charge,m.id,p_nonce,n,'sending');
 perform set_config('aude.payapp_write','on',true);
 update public.counseling_requests set data=data||jsonb_build_object('payapp',jsonb_build_object('id',p_id,'state','sending','amount',n),'version',p_version+1,'updatedAt',now()) where id=p_charge;
 perform set_config('aude.payapp_write','off',true);
 return jsonb_build_object('phone',m.phone,'amount',n);
end $$;

create function public.aude_payapp_result(p_id uuid,p_state text,p_mul text,p_url text)
returns void language plpgsql security invoker set search_path='' as $$
declare i public.aude_payapp_intents%rowtype;c public.counseling_requests%rowtype;
begin
 select * into i from public.aude_payapp_intents where id=p_id;
 if i.id is null then raise exception 'Intent missing'; end if;
 select * into c from public.counseling_requests where id=i.charge_id for update;
 select * into i from public.aude_payapp_intents where id=p_id for update;
 if p_state not in ('requested','rejected','unknown') then raise exception 'Invalid result'; end if;
 if p_state='requested' and (p_mul is null or p_url is null or (i.mul_no is not null and i.mul_no<>p_mul))
 then raise exception 'Invalid provider reference'; end if;
 -- A verified callback may have won the race. Never regress settled state.
 if i.state not in ('sending','unknown') then return; end if;
 if p_state='rejected' and i.mul_no is not null then p_state:='review'; end if;
 update public.aude_payapp_intents set state=p_state,mul_no=coalesce(p_mul,mul_no),pay_url=p_url,updated_at=now() where id=p_id;
 perform set_config('aude.payapp_write','on',true);
 update public.counseling_requests set data=data||jsonb_build_object('payapp',jsonb_build_object('id',p_id,'state',p_state,'amount',i.amount),'version',(data->>'version')::integer+1,'updatedAt',now()) where id=c.id;
 perform set_config('aude.payapp_write','off',true);
end $$;

create function public.aude_payapp_feedback(p_id uuid,p_nonce text,p_kind text,p_mul text,p_original text,p_amount integer,p_original_amount integer,p_date date)
returns text language plpgsql security invoker set search_path='' as $$
declare i public.aude_payapp_intents%rowtype;c public.counseling_requests%rowtype;
 payments jsonb; state_next text; refunded integer; receipt jsonb; refund_amount integer; original_no text;
begin
 select * into i from public.aude_payapp_intents where id=p_id;
 if i.id is null then raise exception 'Intent missing'; end if;
 select * into c from public.counseling_requests where id=i.charge_id for update;
 select * into i from public.aude_payapp_intents where id=p_id for update;
 if p_nonce is distinct from i.nonce or p_kind not in ('paid','cancelled','full','partial','waiting')
 or p_mul is null or p_mul !~ '^[0-9]{1,30}$' or p_amount is null or p_amount<=0
 or (p_kind='partial' and (p_original_amount is distinct from i.amount or p_amount>i.amount or p_original is null or p_original=p_mul))
 or (p_kind<>'partial' and p_amount<>i.amount)
 or c.data->'payapp'->>'id' is distinct from i.id::text
 then raise exception 'Feedback mismatch'; end if;
 original_no:=case when p_kind='partial' then p_original else p_mul end;
 if original_no !~ '^[0-9]{1,30}$' or (i.mul_no is not null and original_no<>i.mul_no) then raise exception 'Provider reference mismatch'; end if;
 if exists(select 1 from public.aude_payapp_events where intent_id=p_id and event_kind=p_kind and provider_no=p_mul
 and amount<>p_amount) then raise exception 'Conflicting event'; end if;
 insert into public.aude_payapp_events(intent_id,event_kind,provider_no,amount,event_date)
 values(p_id,p_kind,p_mul,p_amount,p_date) on conflict do nothing;
 if not found then return 'duplicate'; end if;
 payments:=coalesce(c.data->'payments','[]'::jsonb);
 select value into receipt from jsonb_array_elements(payments) where value->>'id'=p_id::text and value->>'direction'='receipt';
 select coalesce(sum((value->>'amount')::integer),0)::integer into refunded
 from jsonb_array_elements(payments) where value->>'direction'='refund' and value->>'receiptId'=p_id::text and not coalesce((value->>'voided')::boolean,false);
 state_next:=i.state;
 if p_kind='paid' then
  if receipt is not null then null;
  elsif i.state in ('sending','requested','unknown') and not coalesce((c.data->>'archived')::boolean,false)
     and jsonb_array_length(payments)=0 and (c.data->>'amount')::integer=i.amount and p_date is not null then
   payments:=payments||jsonb_build_array(jsonb_build_object('id',p_id,'date',p_date,'amount',i.amount,'direction','receipt','method','페이앱','account','aude','evidence','해당 없음','memo','페이앱 결제 승인','provider','payapp'));
   state_next:='paid';
  else state_next:='review'; end if;
 elsif p_kind='cancelled' then
  if i.state in ('sending','requested','unknown') then state_next:='cancelled';
  elsif i.state not in ('cancelled','refunded') then state_next:='review'; end if;
 elsif p_kind in ('full','partial') then
  if receipt is not null and i.state in ('paid','partial') and p_date is not null then
   refund_amount:=case when p_kind='full' then i.amount-refunded else p_amount end;
   if refund_amount>0 and refund_amount<=i.amount-refunded then
    payments:=payments||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'receiptId',p_id,'date',p_date,'amount',refund_amount,'direction','refund','method','페이앱','account','aude','evidence','해당 없음','memo','페이앱 취소 승인','refundReason','페이앱 승인 취소','provider','payapp'));
    state_next:=case when refunded+refund_amount=i.amount then 'refunded' else 'partial' end;
   else state_next:='review'; end if;
  elsif i.state='refunded' and p_kind='full' then null;
  else state_next:='review'; end if;
 end if;
 update public.aude_payapp_intents set state=state_next,mul_no=coalesce(mul_no,original_no),updated_at=now() where id=p_id;
 perform set_config('aude.payapp_write','on',true);
 update public.counseling_requests set data=data||jsonb_build_object('payapp',jsonb_build_object('id',p_id,'state',state_next,'amount',i.amount),'payments',payments,'version',(data->>'version')::integer+1,'updatedAt',now()) where id=c.id;
 perform set_config('aude.payapp_write','off',true);
 return state_next;
end $$;
revoke all on function public.aude_payapp_begin(uuid,integer,uuid,text),public.aude_payapp_result(uuid,text,text,text),public.aude_payapp_feedback(uuid,text,text,text,text,integer,integer,date) from public,anon,authenticated;
grant execute on function public.aude_payapp_begin(uuid,integer,uuid,text),public.aude_payapp_result(uuid,text,text,text),public.aude_payapp_feedback(uuid,text,text,text,text,integer,integer,date) to service_role;
notify pgrst,'reload schema';
commit;
