create or replace function public.aude_guard_login_phone()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.withdrawn_at is not null or new.email is not null or new.phone is null then return new; end if;
  if tg_op='UPDATE' then
    if old.phone is not distinct from new.phone and old.email is null and old.withdrawn_at is null then return new; end if;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.phone, 5731));
  if exists (select 1 from public.aude_members where phone=new.phone and email is null
    and withdrawn_at is null and id is distinct from new.id) then
    raise exception 'Phone login already exists' using errcode='23505';
  end if;
  return new;
end $$;
revoke all on function public.aude_guard_login_phone() from public, anon, authenticated;
drop trigger if exists aude_guard_login_phone on public.aude_members;
create trigger aude_guard_login_phone before insert or update of phone,email,withdrawn_at
on public.aude_members for each row execute function public.aude_guard_login_phone();
