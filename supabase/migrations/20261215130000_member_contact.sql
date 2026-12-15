-- phone remains NOT NULL. verified_at refers to the selected login identifier.
alter table public.aude_members
  add column email text,
  add column phone_verified_at timestamptz,
  add constraint aude_member_email_format check (
    email is null or (email=lower(btrim(email)) and length(email) between 5 and 254
      and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
  add constraint aude_members_preview_email_key unique (preview,email);
update public.aude_members set phone_verified_at=verified_at where not preview and verified_at is not null;
alter table public.aude_members add constraint aude_member_contact_verified check (
  preview or (email is null and phone_verified_at is not null) or (email is not null and phone_verified_at is null)
);
-- An unverified contact must never reserve somebody else's phone login.
create unique index aude_member_phone_login on public.aude_members(preview,phone) where email is null;
alter table public.aude_members drop constraint aude_members_preview_phone_key;
notify pgrst, 'reload schema';
