-- Use the existing UUID trip IDs, names, dates and destination positions.
begin;

alter table public.trips
  add column if not exists budget_php numeric;

-- Fail the review migration rather than silently using incompatible date or currency columns.
do $contract$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'trips'
      and ((column_name = 'travel_date' and data_type <> 'date')
        or (column_name = 'budget_php' and data_type <> 'numeric')
        or (column_name = 'name' and data_type not in ('text', 'character varying')))
  ) then
    raise exception 'Confirm the deployed trip name/date/budget column types before applying mobile sync.';
  end if;
end;
$contract$;

-- Do not repair duplicates automatically. A failed unique-index build leaves existing rows intact.
create unique index if not exists suroy_mobile_favorite_identity_idx
  on public.favorites (user_id, destination_id);
create unique index if not exists suroy_mobile_trip_place_identity_idx
  on public.trip_destinations (trip_id, destination_id);
create index if not exists suroy_mobile_trip_owner_idx on public.trips (user_id, id);

create policy suroy_mobile_favorite_published_insert on public.favorites
  as restrictive for insert to authenticated
  with check (exists (select 1 from public.destinations d
    where d.destination_id = favorites.destination_id and d.is_published));
create policy suroy_mobile_trip_place_published_insert on public.trip_destinations
  as restrictive for insert to authenticated
  with check (exists (select 1 from public.destinations d
    where d.destination_id = trip_destinations.destination_id and d.is_published));

create view public.mobile_personal_trips with (security_invoker = true) as
select t.id as trip_id, t.id::text as id, t.user_id, t.name as trip_name, t.travel_date, t.budget_php,
       array(select td.destination_id::text from public.trip_destinations td
             where td.trip_id = t.id order by td.position) as destination_ids
from public.trips t
where t.user_id = (select auth.uid());

revoke all on public.mobile_personal_trips from public, anon, authenticated;
grant select on public.mobile_personal_trips to authenticated;

create function public.suroy_mobile_update_trip(
  p_user_id uuid, p_trip_id text, p_trip_name text, p_travel_date date,
  p_budget_php numeric, p_destination_ids bigint[]
) returns void
language plpgsql security invoker set search_path = '' as $update_trip$
declare
  trip_key public.trips.id%type;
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

  update public.trips set name = btrim(p_trip_name), travel_date = p_travel_date, budget_php = p_budget_php
    where id = trip_key and user_id = p_user_id;
  delete from public.trip_destinations td where td.trip_id = trip_key
    and not (td.destination_id = any(p_destination_ids));

  -- Preserve unchanged links, including historical links to places that were later unpublished.
  insert into public.trip_destinations (trip_id, destination_id, position)
    select trip_key, requested.destination_id,
      coalesce((select max(td.position) from public.trip_destinations td where td.trip_id = trip_key), 0)
        + row_number() over (order by min(requested.ordinality))
    from unnest(p_destination_ids) with ordinality as requested(destination_id, ordinality)
    where not exists (select 1 from public.trip_destinations td
      where td.trip_id = trip_key and td.destination_id = requested.destination_id)
    group by requested.destination_id;
end;
$update_trip$;

create function public.suroy_mobile_delete_trip(p_user_id uuid, p_trip_id text) returns void
language plpgsql security invoker set search_path = '' as $delete_trip$
declare
  trip_key public.trips.id%type;
begin
  if p_user_id is null or p_user_id is distinct from (select auth.uid()) then
    raise exception 'Account changed.' using errcode = '42501';
  end if;

  select t.id into trip_key from public.trips t
    where t.user_id = p_user_id and t.id = p_trip_id::uuid for update;
  if not found then return; end if;

  delete from public.trip_destinations td where td.trip_id = trip_key;
  delete from public.trips where id = trip_key and user_id = p_user_id;
end;
$delete_trip$;

revoke all on function public.suroy_mobile_update_trip(uuid, text, text, date, numeric, bigint[]),
  public.suroy_mobile_delete_trip(uuid, text) from public, anon, authenticated;
grant execute on function public.suroy_mobile_update_trip(uuid, text, text, date, numeric, bigint[]),
  public.suroy_mobile_delete_trip(uuid, text) to authenticated;

commit;
