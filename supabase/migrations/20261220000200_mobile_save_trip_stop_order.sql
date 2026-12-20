begin;

-- The existing trip-owner policies also restrict updates of this column.
grant update (position) on public.trip_destinations to authenticated;

create or replace function public.suroy_mobile_update_trip(
  p_user_id uuid, p_trip_id text, p_trip_name text, p_travel_date date,
  p_budget_php numeric, p_destination_ids bigint[]
) returns void
language plpgsql security invoker set search_path = '' as $update_trip$
declare
  trip_key public.trips.id%type;
  ordered_destination_ids bigint[];
  stop_count integer;
begin
  if p_user_id is null or p_user_id is distinct from (select auth.uid()) then
    raise exception 'Account changed.' using errcode = '42501';
  end if;
  if nullif(btrim(p_trip_name), '') is null or p_travel_date is null or not isfinite(p_travel_date)
    or (p_budget_php is not null and (p_budget_php < 0
    or p_budget_php::text in ('NaN', 'Infinity', '-Infinity')))
    or p_destination_ids is null or array_position(p_destination_ids, null) is not null then
    raise exception 'Invalid trip data.' using errcode = '22023';
  end if;

  select t.id into trip_key from public.trips t
    where t.user_id = p_user_id and t.id = p_trip_id::uuid for update;
  if not found then raise exception 'Trip unavailable.' using errcode = '42501'; end if;

  select coalesce(array_agg(destination_id order by first_position), '{}'::bigint[])
    into ordered_destination_ids
    from (
      select destination_id, min(ordinality) as first_position
        from unnest(p_destination_ids) with ordinality as requested(destination_id, ordinality)
        group by destination_id
    ) as unique_stops;
  stop_count := cardinality(ordered_destination_ids);

  update public.trips set name = btrim(p_trip_name), travel_date = p_travel_date, budget_php = p_budget_php
    where id = trip_key and user_id = p_user_id;
  delete from public.trip_destinations td where td.trip_id = trip_key
    and not (td.destination_id = any(ordered_destination_ids));

  -- Move changing links through vacant positions above the final range so swaps
  -- respect the unique position constraint. Existing links can be unpublished.
  with moving_stops as (
    select td.destination_id, row_number() over (order by requested.ordinality) as slot_number
    from unnest(ordered_destination_ids) with ordinality as requested(destination_id, ordinality)
    join public.trip_destinations td on td.trip_id = trip_key and td.destination_id = requested.destination_id
    where td.position <> requested.ordinality
  ), vacant_positions as (
    select candidate.position, row_number() over (order by candidate.position) as slot_number
    from generate_series(stop_count + 1, stop_count * 3) as candidate(position)
    where not exists (
      select 1 from public.trip_destinations td
      where td.trip_id = trip_key and td.position = candidate.position
    )
  )
  update public.trip_destinations td
    set position = vacant.position
    from moving_stops moving join vacant_positions vacant using (slot_number)
    where td.trip_id = trip_key and td.destination_id = moving.destination_id;

  update public.trip_destinations td
    set position = requested.ordinality
    from unnest(ordered_destination_ids) with ordinality as requested(destination_id, ordinality)
    where td.trip_id = trip_key and td.destination_id = requested.destination_id
      and td.position <> requested.ordinality;

  insert into public.trip_destinations (trip_id, destination_id, position)
    select trip_key, requested.destination_id, requested.ordinality
    from unnest(ordered_destination_ids) with ordinality as requested(destination_id, ordinality)
    where not exists (
      select 1 from public.trip_destinations td
      where td.trip_id = trip_key and td.destination_id = requested.destination_id
    );
end;
$update_trip$;

commit;
