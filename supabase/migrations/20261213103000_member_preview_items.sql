create table public.member_preview_items (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.aude_members(id) on delete cascade,
 sent_at timestamptz not null default now(),
 sender text not null check(sender in ('client','office')),
 body text not null,
 seen boolean default false,
 kind text not null default 'chat' check(kind in ('chat','request','file','booking')),
 details jsonb not null default '{}',
 attachment text,
 check(length(attachment)<=1000000)
);
create index member_preview_feed on public.member_preview_items(client_id,kind,sent_at desc);
alter table public.member_preview_items enable row level security;
revoke all on public.member_preview_items from anon,authenticated,public;
grant select,insert,update,delete on public.member_preview_items to service_role;
