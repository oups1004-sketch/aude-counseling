create extension if not exists pg_cron;
alter table public.aude_members add column privacy_version text;
alter table public.story_submissions add column purge_at timestamptz;
alter table public.counseling_requests add column purge_at timestamptz;
alter table public.member_preview_items add column purge_at timestamptz;
create table public.story_publication_consents(
 submission_id uuid primary key, accepted_at timestamptz not null,
 terms_version text not null, expires_at timestamptz not null
);
alter table public.story_publication_consents enable row level security;
revoke all on public.story_publication_consents from public,anon,authenticated;
grant select,delete on public.story_publication_consents to service_role;

create function public.aude_intake_deadline() returns trigger language plpgsql security definer
set search_path='' set timezone='Asia/Seoul' as $$
begin
 if tg_op='INSERT' then
  new.purge_at:=null;
  if new.data->>'privacyVersion'='aude-2026-12-v1' then
   if tg_table_name='story_submissions' then
    new.purge_at:=now()+interval '1 year';
    if new.data->>'contentConsent'='true' then
     insert into public.story_publication_consents values(new.id,now(),'aude-2026-12-v1',new.purge_at) on conflict do nothing;
    end if;
   elsif new.data->>'type'='counseling' then
    new.purge_at:=now()+interval '3 months';
   end if;
  end if;
 elsif tg_table_name='counseling_requests' and
   (new.data->>'adminManagedClient'='true' or new.data->>'admissionStatus'='확정' or new.status in ('진행','종결','확정')) then
  new.purge_at:=null;
 end if;
 return new;
end $$;
revoke execute on function public.aude_intake_deadline() from public,anon,authenticated;
create trigger story_deadline before insert on public.story_submissions for each row execute function public.aude_intake_deadline();
create trigger application_deadline before insert or update on public.counseling_requests for each row execute function public.aude_intake_deadline();

create function public.aude_member_deadline() returns trigger language plpgsql set search_path='' set timezone='Asia/Seoul' as $$
begin
 if new.kind='request' and new.details->>'privacyVersion'='aude-2026-12-v1' then
  new.purge_at:=now()+interval '3 months';
 elsif new.kind='booking' then
  update public.member_preview_items set purge_at=null
   where client_id=new.client_id and kind='request' and purge_at is not null and id::text=new.details->>'requestId';
 end if;
 return new;
end $$;
create trigger member_deadline before insert on public.member_preview_items for each row execute function public.aude_member_deadline();

create function public.aude_purge_expired() returns void language plpgsql set search_path='' as $$
begin
 delete from public.story_submissions where purge_at<=now() and data->>'privacyVersion'='aude-2026-12-v1';
 delete from public.story_publication_consents where expires_at<=now();
 delete from public.counseling_requests where purge_at<=now() and data->>'type'='counseling'
  and data->>'privacyVersion'='aude-2026-12-v1' and data->>'adminManagedClient' is distinct from 'true'
  and data->>'admissionStatus' is distinct from '확정' and status not in ('진행','종결','확정');
 delete from public.member_preview_items where kind='request' and purge_at<=now() and details->>'privacyVersion'='aude-2026-12-v1';
end $$;
revoke execute on function public.aude_purge_expired() from public,anon,authenticated;
select cron.schedule('aude-expired-intake','*/15 * * * *','select public.aude_purge_expired()');
