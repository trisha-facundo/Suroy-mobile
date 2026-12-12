-- Review against the existing profiles, favorites, trips and trip_destinations schema.
-- Keep dashboard reporting behind the existing admin-only RPCs. Mobile sync is a later rollout.
begin;

do $personal$
declare
  table_name text;
  owner_check text;
  profile_columns text;
begin
  foreach table_name in array array['profiles', 'favorites', 'trips', 'trip_destinations'] loop
    owner_check := case when table_name = 'trip_destinations' then
      'exists (select 1 from public.trips t where t.trip_id = trip_destinations.trip_id and t.user_id = (select auth.uid()))'
      else 'user_id = (select auth.uid())' end;
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('create policy suroy_mobile_personal_deny_guests on public.%I as restrictive for all to anon using (false) with check (false)', table_name);
    execute format('create policy suroy_mobile_personal_owner_limit on public.%I as restrictive for all to authenticated using (%s) with check (%s)', table_name, owner_check, owner_check);
    execute format('create policy suroy_mobile_personal_owner_access on public.%I for all to authenticated using (%s) with check (%s)', table_name, owner_check, owner_check);
  end loop;

  -- A table-level revoke does not cancel an older column grant. Keep role/email writes trusted.
  select string_agg(quote_ident(attname), ', ' order by attnum) into profile_columns
    from pg_attribute where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped;
  execute format('revoke insert (%1$s), update (%1$s) on public.profiles from public, anon, authenticated', profile_columns);
end;
$personal$;

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, delete on public.trip_destinations to authenticated;

commit;
