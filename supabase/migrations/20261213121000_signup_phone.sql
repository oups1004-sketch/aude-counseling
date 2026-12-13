alter table public.aude_members add column if not exists birth_date date;
create table public.aude_signup_codes(
 id uuid primary key, target text not null, proof text not null,
 created_at timestamptz not null default now(), tries int not null default 0
);
alter table public.aude_signup_codes enable row level security;
revoke all on public.aude_signup_codes from anon, authenticated, public;
create function public.reserve_signup_code(ticket uuid, recipient text, signature text)
returns boolean language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(487271);

 if (select count(*) from public.aude_signup_codes where created_at>now()-interval '24 hours')>=100
 or (select count(*) from public.aude_signup_codes where target=recipient and created_at>now()-interval '24 hours')>=5
 or exists(select from public.aude_signup_codes where target=recipient and created_at>now()-interval '1 minute') then return false; end if;
 insert into public.aude_signup_codes(id,target,proof) values(ticket,recipient,signature);
 return true;
end $$;
create function public.check_signup_code(ticket uuid, signature text)
returns boolean language plpgsql set search_path='' as $$
declare matched boolean;
begin
 update public.aude_signup_codes set tries=case when proof=signature then 5 else tries+1 end
 where id=ticket and tries<5 and created_at>now()-interval '3 minutes' returning proof=signature into matched;
 return coalesce(matched,false);
end $$;
revoke all on function public.reserve_signup_code(uuid,text,text),public.check_signup_code(uuid,text) from public,anon,authenticated;
grant execute on function public.reserve_signup_code(uuid,text,text),public.check_signup_code(uuid,text) to service_role;
grant select,insert,update,delete on public.aude_signup_codes to service_role;
