alter table public.office_rooms
  add column login_id text unique,
  add column password_digest text,
  add column login_version uuid not null default gen_random_uuid(),
  add column attempts integer not null default 0,
  add column attempt_start timestamptz,
  add constraint office_login_pair check ((login_id is null) = (password_digest is null));

-- Reserve an attempt before checking the password, including simultaneous requests.
create function public.office_login_attempt(identifier text)
returns table(client_id uuid, password_digest text, login_version uuid)
language sql security invoker set search_path = '' as $$
  update public.office_rooms as r
  set attempts = case when r.attempt_start is null or r.attempt_start <= now()-interval '15 minutes'
                      then 1 else r.attempts+1 end,
      attempt_start = case when r.attempt_start is null or r.attempt_start <= now()-interval '15 minutes'
                           then now() else r.attempt_start end
  where r.login_id = identifier
    and (r.attempts < 8 or r.attempt_start <= now()-interval '15 minutes')
  returning r.client_id, r.password_digest, r.login_version;
$$;
revoke all on function public.office_login_attempt(text) from public, anon, authenticated;
grant execute on function public.office_login_attempt(text) to service_role;
