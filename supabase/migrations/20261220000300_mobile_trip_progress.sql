begin;

alter table public.trips add column completed_at timestamptz;
alter table public.trip_destinations add column visited_at timestamptz;

grant update (visited_at) on public.trip_destinations to authenticated;

create or replace view public.mobile_personal_trips with (security_invoker = true) as
select t.id as trip_id, t.id::text as id, t.user_id, t.name as trip_name, t.travel_date, t.budget_php,
       array(select td.destination_id::text from public.trip_destinations td
             where td.trip_id = t.id order by td.position) as destination_ids,
       array(select td.destination_id::text from public.trip_destinations td
             where td.trip_id = t.id and td.visited_at is not null order by td.position) as visited_destination_ids,
       t.completed_at
from public.trips t
where t.user_id = (select auth.uid());

create function public.suroy_mobile_set_trip_progress(
  p_trip_id uuid, p_action text, p_destination_id bigint default null
) returns timestamptz
language plpgsql security invoker set search_path = '' as $progress$
declare
  trip_completed_at timestamptz;
begin
  select t.completed_at into trip_completed_at
    from public.trips t where t.id = p_trip_id and t.user_id = (select auth.uid()) for update;
  if not found then
    raise exception 'Trip unavailable.' using errcode = '42501';
  end if;

  if p_action = 'finish' or p_action = 'reopen' then
    update public.trips t
    set completed_at = case when p_action = 'finish' then coalesce(t.completed_at, now()) end
    where t.id = p_trip_id
    returning t.completed_at into trip_completed_at;
  elsif p_action in ('visit', 'undo') and p_destination_id is not null then
    if trip_completed_at is not null then
      raise exception 'Reopen the trip before changing its stops.' using errcode = '22023';
    end if;
    update public.trip_destinations td
    set visited_at = case when p_action = 'visit' then coalesce(td.visited_at, now()) end
    where td.trip_id = p_trip_id and td.destination_id = p_destination_id;
    if not found then
      raise exception 'This stop is not in the trip.' using errcode = '22023';
    end if;
  else
    raise exception 'Invalid trip progress action.' using errcode = '22023';
  end if;

  return trip_completed_at;
end;
$progress$;

revoke all on function public.suroy_mobile_set_trip_progress(uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.suroy_mobile_set_trip_progress(uuid, text, bigint) to authenticated;

notify pgrst, 'reload schema';

commit;
