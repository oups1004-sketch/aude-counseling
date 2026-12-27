-- Retire only the on-site conversation system. Applications and files share this table.
drop trigger if exists aude_signal_chat on public.member_preview_items;
drop trigger if exists aude_signal_chat_seen on public.member_preview_items;
drop function if exists public.aude_signal_chat();
drop view if exists public.aude_threads;
drop function if exists public.aude_booking_message(uuid,uuid,int,text);
drop function if exists public.office_login_attempt(text);
drop table if exists public.office_messages;
drop table if exists public.office_rooms;
alter table public.aude_members drop column if exists room_signal;
drop index if exists public.aude_chat_order;
delete from public.member_preview_items where kind='chat';
alter table public.member_preview_items
  alter column kind drop default,
  drop constraint if exists member_preview_items_kind_check,
  add constraint member_preview_items_kind_check check(kind in ('request','file','booking'));
notify pgrst,'reload schema';
