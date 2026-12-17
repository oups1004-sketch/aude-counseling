create policy aude_members_only on public.counseling_requests as restrictive for insert to anon,authenticated with check (coalesce(data->>'type','') not in ('counseling','assessment','member-case'));
