create table public.aude_case_seq(period text primary key,n int not null);
alter table public.aude_case_seq enable row level security;
alter table public.aude_members add column case_no text unique;
create function public.aude_assign_case() returns trigger language plpgsql set search_path='' as $$
declare prefix text; seq int;
begin
 if tg_op='UPDATE' and old.case_no is not null then
 new.case_no:=old.case_no; return new;
 end if;
 prefix:=(case when new.preview then 'T-' else '' end)||to_char(new.created_at at time zone 'Asia/Seoul','YY-MM');
 insert into public.aude_case_seq as s values(prefix,1) on conflict(period) do update set n=s.n+1 returning n into seq;
 new.case_no:=prefix||'-'||case when seq<10 then '0' else '' end||seq;
 return new;
end $$;
create trigger aude_case_number before insert or update of case_no on public.aude_members for each row execute function public.aude_assign_case();
update public.aude_members set case_no=null where case_no is null;
alter table public.aude_members alter column case_no set not null;
create table public.aude_journal(id uuid primary key default gen_random_uuid(),title text not null,topic text not null,body text not null,cover text not null default '',video text not null default '',published boolean not null default false,issue_date date not null,views bigint not null default 0);
alter table public.aude_journal enable row level security;
revoke all on public.aude_case_seq,public.aude_journal from public,anon,authenticated;
grant all on public.aude_case_seq,public.aude_journal to service_role;
create function public.aude_view_post(post_id uuid) returns void language sql set search_path='' as $$ update public.aude_journal set views=views+1 where id=post_id and published $$;
revoke all on function public.aude_view_post(uuid) from public,anon,authenticated;
grant execute on function public.aude_view_post(uuid) to service_role;
