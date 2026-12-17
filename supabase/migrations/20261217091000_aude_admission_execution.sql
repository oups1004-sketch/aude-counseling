alter function public.aude_admit_member(uuid,uuid) security definer;
revoke all on function public.aude_admit_member(uuid,uuid) from public,anon,authenticated;
grant execute on function public.aude_admit_member(uuid,uuid) to service_role;
notify pgrst,'reload schema';
