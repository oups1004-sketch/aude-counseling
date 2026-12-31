-- A service-only flag is supplied exclusively for the configured real test signup.
alter table public.aude_members add column test_signup boolean not null default false;
alter table public.aude_members add constraint aude_members_test_signup_live
  check (not test_signup or preview is false);
grant select(test_signup), insert(test_signup) on public.aude_members to service_role;

create or replace function public.aude_guard_login_phone()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare
  allow_test_preview boolean := false;
begin
  if new.withdrawn_at is not null or new.email is not null or new.phone is null then return new; end if;
  if tg_op='UPDATE' then
    if old.phone is not distinct from new.phone and old.email is null and old.withdrawn_at is null then return new; end if;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.phone, 5731));
  if tg_op='INSERT' and new.preview is false and new.test_signup then
    allow_test_preview := exists (
      select 1 from public.aude_members
      where phone=new.phone and preview is false and test_reset_at is not null and withdrawn_at is not null
    );
  end if;
  if exists (
    select 1 from public.aude_members
    where phone=new.phone and email is null and withdrawn_at is null
      and id is distinct from new.id
      and not (allow_test_preview and preview is true)
  ) then
    raise exception 'Phone login already exists' using errcode='23505';
  end if;
  return new;
end $function$;
notify pgrst, 'reload schema';
