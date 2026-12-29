alter table public.aude_cancel_inbox add column if not exists reason text check(char_length(reason)<=300);
create or replace function public.aude_close_intake_sync() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_when='BEFORE' then
   if new.intake_closed_at is not null and old.cancelled_at is null then
    new.cancelled_at:=new.intake_closed_at;
    new.cancel_reason:=coalesce((select reason from public.aude_cancel_inbox where target_id=new.id and member_id=new.client_id and target_type='application' and resolved_at is null limit 1),new.cancel_reason);
   end if;
   return new;
 end if;
 if old.cancelled_at is null and new.cancelled_at is not null and new.body like '개인상담%' and new.kind='request' and new.sender='client' then
  perform 1 from public.aude_members where id=new.client_id for update;
  if not exists(select 1 from public.aude_active_intake where client_id=new.client_id and service='counseling')
  and not exists(select 1 from public.aude_members m join public.counseling_requests a on a.data->>'clientId'=m.linked_case::text where m.id=new.client_id and a.data->>'type'='aude-appointment' and a.data->>'kind'='개인상담' and a.data->>'status'='예약' and coalesce(a.data->>'archived','false')<>'true') then
   update public.aude_form_packets set cancelled_at=now() where client_id=new.client_id and signed_at is null and receipt is null and cancelled_at is null and created_at between new.sent_at and new.cancelled_at and jsonb_array_length(docs)=1 and docs->0->>'key'='session';
  end if;
 end if;
 return new;
end $$;
revoke all on function public.aude_close_intake_sync() from public,anon,authenticated;
create trigger aude_close_sync before update of intake_closed_at on public.member_preview_items for each row execute function public.aude_close_intake_sync();
create trigger aude_cancel_document after update on public.member_preview_items for each row when(old.cancelled_at is null and new.cancelled_at is not null) execute function public.aude_close_intake_sync();
notify pgrst,'reload schema';