-- Only director-reset test registrations may release a reserved phone.
alter table public.aude_members add column test_reset_at timestamptz;
alter table public.aude_members add constraint aude_members_test_reset_withdrawn
  check (test_reset_at is null or (preview is false and withdrawn_at is not null));
grant select(test_reset_at), update(test_reset_at) on public.aude_members to service_role;
create unique index aude_member_phone_reserved on public.aude_members(preview, phone)
  where email is null and test_reset_at is null;
drop index public.aude_member_phone_login;
alter index public.aude_member_phone_reserved rename to aude_member_phone_login;
notify pgrst, 'reload schema';
