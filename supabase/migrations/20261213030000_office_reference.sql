create table public.aude_intake_counters (
  series text primary key,
  last_number integer not null
);
alter table public.aude_intake_counters enable row level security;
revoke all on public.aude_intake_counters from public, anon, authenticated;

create function public.aude_assign_reference() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  prefix text := tg_argv[0] || to_char(new.created_at at time zone 'Asia/Seoul','YY');
  n integer;
begin
  if tg_op = 'UPDATE' then
    new.office_reference := old.office_reference;
    return new;
  end if;
  new.office_reference := null;
  if tg_table_name = 'counseling_requests' and coalesce(new.data->>'type','counseling') <> 'counseling' then
    return new;
  end if;
  insert into public.aude_intake_counters as counters values (prefix,1)
    on conflict (series) do update set last_number = counters.last_number + 1
    returning last_number into n;
  new.office_reference := prefix || '-' || case when n < 10 then '0' else '' end || n;
  return new;
end $$;
revoke execute on function public.aude_assign_reference() from public, anon, authenticated;

alter table public.counseling_requests add column office_reference text unique;
with numbered as (
  select id, '' || to_char(created_at at time zone 'Asia/Seoul','YY') as prefix,
    row_number() over (partition by to_char(created_at at time zone 'Asia/Seoul','YY') order by created_at,id) as n
  from public.counseling_requests
  where coalesce(data->>'type','counseling') = 'counseling'
)
update public.counseling_requests as target
set office_reference = prefix || '-' || case when n < 10 then '0' else '' end || n
from numbered where target.id = numbered.id;

insert into public.aude_intake_counters
select split_part(office_reference,'-',1), count(*)::integer
from public.counseling_requests where office_reference is not null group by 1;

create trigger assign_reference before insert or update of office_reference on public.counseling_requests
for each row execute function public.aude_assign_reference('');

alter table public.story_submissions add column office_reference text unique;
with numbered as (
  select id, 'S' || to_char(created_at at time zone 'Asia/Seoul','YY') as prefix,
    row_number() over (partition by to_char(created_at at time zone 'Asia/Seoul','YY') order by created_at,id) as n
  from public.story_submissions
  
)
update public.story_submissions as target
set office_reference = prefix || '-' || case when n < 10 then '0' else '' end || n
from numbered where target.id = numbered.id;

insert into public.aude_intake_counters
select split_part(office_reference,'-',1), count(*)::integer
from public.story_submissions where office_reference is not null group by 1;

create trigger assign_reference before insert or update of office_reference on public.story_submissions
for each row execute function public.aude_assign_reference('S');
