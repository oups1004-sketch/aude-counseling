create or replace function public.aude_system_storage_usage()
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object(
 'databaseBytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
 'storageBytes', coalesce((select sum(case when metadata->>'size' ~ '^[0-9]{1,18}$' then (metadata->>'size')::numeric else 0 end) from storage.objects),0)
 );
$$;
revoke all on function public.aude_system_storage_usage() from public, anon, authenticated;
grant execute on function public.aude_system_storage_usage() to service_role;
