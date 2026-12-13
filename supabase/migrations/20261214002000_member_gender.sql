alter table public.aude_members add column if not exists gender text check (gender in ('남성','여성','기타'));
