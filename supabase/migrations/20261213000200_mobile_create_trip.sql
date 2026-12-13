-- Requires the mobile personal sync and owner policies.
begin;

alter table public.trips add column if not exists mobile_create_request_id text;
create unique index if not exists suroy_mobile_trip_create_request_idx
  on public.trips (user_id, mobile_create_request_id);

create function public.suroy_mobile_create_trip(
  p_user_id uuid, p_trip_name text, p_travel_date date, p_budget_php numeric,
  p_destination_ids bigint[], p_request_id text
) returns text
language plpgsql security invoker set search_path = '' as $create_trip$
declare
  trip_key public.trips.id%type;
begin
  if p_user_id is null or p_user_id is distinct from (select auth.uid()) then
    raise exception 'Account changed.' using errcode = '42501';
  end if;
  if nullif(btrim(p_trip_name), '') is null or p_travel_date is null or not isfinite(p_travel_date)
    or p_request_id is null or p_request_id !~ '^[a-z0-9-]{1,64}$'
    or coalesce(cardinality(p_destination_ids), 0) = 0
    or array_position(p_destination_ids, null) is not null
    or (p_budget_php is not null and (p_budget_php < 0
      or p_budget_php::text in ('NaN', 'Infinity', '-Infinity'))) then
    raise exception 'Invalid trip data.' using errcode = '22023';
  end if;

  insert into public.trips (user_id, name, travel_date, budget_php, mobile_create_request_id)
    values (p_user_id, btrim(p_trip_name), p_travel_date, p_budget_php, p_request_id)
    on conflict (user_id, mobile_create_request_id) do nothing
    returning id into trip_key;

  if not found then
    select t.id into strict trip_key from public.trips t
      where t.user_id = p_user_id and t.mobile_create_request_id = p_request_id;
    return trip_key::text;
  end if;

  -- The existing policies enforce trip ownership and destination publication.
  insert into public.trip_destinations (trip_id, destination_id, position)
    select trip_key, requested.destination_id, row_number() over (order by min(requested.ordinality))
    from unnest(p_destination_ids) with ordinality as requested(destination_id, ordinality)
    group by requested.destination_id;
  return trip_key::text;
end;
$create_trip$;

revoke all on function public.suroy_mobile_create_trip(uuid, text, date, numeric, bigint[], text)
  from public, anon, authenticated;
grant execute on function public.suroy_mobile_create_trip(uuid, text, date, numeric, bigint[], text)
  to authenticated;

create function public.suroy_mobile_add_trip_destination(p_trip_id uuid, p_destination_id bigint)
returns void
language plpgsql security invoker set search_path = '' as $add_place$
begin
  -- Serialize with edits and other additions to the same trip before assigning a position.
  perform 1 from public.trips t where t.id = p_trip_id and t.user_id = (select auth.uid()) for update;
  if not found then raise exception 'Trip unavailable.' using errcode = '42501'; end if;

  if not exists (select 1 from public.trip_destinations td
    where td.trip_id = p_trip_id and td.destination_id = p_destination_id) then
    insert into public.trip_destinations (trip_id, destination_id, position)
      select p_trip_id, p_destination_id, coalesce(max(td.position), 0) + 1
      from public.trip_destinations td where td.trip_id = p_trip_id;
  end if;
end;
$add_place$;

revoke all on function public.suroy_mobile_add_trip_destination(uuid, bigint) from public, anon, authenticated;
grant execute on function public.suroy_mobile_add_trip_destination(uuid, bigint) to authenticated;

commit;
