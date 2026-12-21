begin;

create table if not exists public.facilities (
  facility_id bigint generated always as identity primary key,
  facility_name text not null unique
);

create table if not exists public.destination_facilities (
  destination_id bigint not null references public.destinations (destination_id) on delete cascade,
  facility_id bigint not null references public.facilities (facility_id) on delete cascade,
  primary key (destination_id, facility_id)
);

create index if not exists destination_facilities_facility_idx on public.destination_facilities (facility_id);

alter table public.facilities enable row level security;
alter table public.destination_facilities enable row level security;
revoke all on public.facilities, public.destination_facilities from public, anon, authenticated;
grant select on public.facilities, public.destination_facilities to anon, authenticated;
grant insert, update, delete on public.facilities, public.destination_facilities to authenticated;

drop policy if exists suroy_facilities_read on public.facilities;
create policy suroy_facilities_read on public.facilities for select to anon, authenticated using (true);
drop policy if exists suroy_facilities_admin on public.facilities;
create policy suroy_facilities_admin on public.facilities for all to authenticated
  using ((select suroy_private.is_catalog_admin()))
  with check ((select suroy_private.is_catalog_admin()));

drop policy if exists suroy_destination_facilities_read on public.destination_facilities;
create policy suroy_destination_facilities_read on public.destination_facilities for select to anon, authenticated using (true);
drop policy if exists suroy_destination_facilities_admin on public.destination_facilities;
create policy suroy_destination_facilities_admin on public.destination_facilities for all to authenticated
  using ((select suroy_private.is_catalog_admin()))
  with check ((select suroy_private.is_catalog_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('destination-images', 'destination-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists suroy_destination_image_admin on storage.objects;
create policy suroy_destination_image_admin on storage.objects for all to authenticated
  using (bucket_id = 'destination-images' and (select suroy_private.is_catalog_admin()))
  with check (bucket_id = 'destination-images' and (select suroy_private.is_catalog_admin()));

create or replace function public.suroy_admin_save_destination(
  p_id bigint, p_record jsonb, p_activities text[], p_facilities text[], p_expenses jsonb,
  out saved_id bigint
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $save_destination$
declare
  item public.destinations := jsonb_populate_record(null::public.destinations, p_record);
begin
  if not suroy_private.is_catalog_admin() then
    raise exception 'Admin access is required.' using errcode = '42501';
  end if;

  if p_id is null then
    insert into public.destinations (
      name, category_id, barangay, description, operating_hours, entrance_fee,
      contact_information, latitude, longitude, featured, image_url
    ) values (
      item.name, item.category_id, item.barangay, item.description, item.operating_hours, item.entrance_fee,
      item.contact_information, item.latitude, item.longitude, item.featured, item.image_url
    ) returning destination_id into saved_id;
  else
    update public.destinations
    set name = item.name, category_id = item.category_id, barangay = item.barangay,
        description = item.description, operating_hours = item.operating_hours,
        entrance_fee = item.entrance_fee, contact_information = item.contact_information,
        latitude = item.latitude, longitude = item.longitude, featured = item.featured, image_url = item.image_url
    where destination_id = p_id
    returning destination_id into saved_id;
  end if;

  if saved_id is null then
    raise exception 'Destination could not be saved.' using errcode = 'P0002';
  end if;

  insert into public.activities (activity_name)
  select distinct name from unnest(p_activities) as names(name)
  on conflict (activity_name) do nothing;

  delete from public.destination_activities where destination_id = saved_id;
  insert into public.destination_activities (destination_id, activity_id)
  select saved_id, activity_id from public.activities where activity_name = any(p_activities);

  insert into public.facilities (facility_name)
  select distinct name from unnest(p_facilities) as names(name)
  on conflict (facility_name) do nothing;

  delete from public.destination_facilities where destination_id = saved_id;
  insert into public.destination_facilities (destination_id, facility_id)
  select saved_id, facility_id from public.facilities where facility_name = any(p_facilities);

  delete from public.destination_expenses where destination_id = saved_id;
  insert into public.destination_expenses (destination_id, expense_type, estimated_amount_php, charge_basis, description)
  select saved_id, e.expense_type, e.estimated_amount_php, e.charge_basis, e.description
  from jsonb_to_recordset(p_expenses) as e(
    expense_type text, estimated_amount_php numeric, charge_basis text, description text
  );

end;
$save_destination$;

create or replace function public.suroy_admin_users()
returns table (
  user_id uuid, full_name text, email text, role text, created_at timestamptz,
  trips_count bigint, favorites_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not suroy_private.is_catalog_admin() then
    raise exception 'Admin access is required.' using errcode = '42501';
  end if;

  return query
  select p.user_id, p.full_name, p.email,
         case when u.raw_app_meta_data ->> 'suroy_role' = 'admin' then 'admin' else 'traveler' end,
         p.created_at,
         (select count(*) from public.trips t where t.user_id = p.user_id),
         (select count(*) from public.favorites f where f.user_id = p.user_id)
  from public.profiles p
  join auth.users u on u.id = p.user_id
  order by p.created_at desc, p.user_id;
end;
$$;

create or replace function public.suroy_admin_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not suroy_private.is_catalog_admin() then
    raise exception 'Admin access is required.' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'favorites', coalesce((
      select jsonb_object_agg(f.destination_id, f.total)
      from (select destination_id, count(*) as total from public.favorites group by destination_id) f
    ), '{}'::jsonb),
    'trips', coalesce((
      select jsonb_object_agg(t.destination_id, t.total)
      from (select destination_id, count(*) as total from public.trip_destinations group by destination_id) t
    ), '{}'::jsonb)
  );
end;
$$;

revoke all on function public.suroy_admin_save_destination(bigint, jsonb, text[], text[], jsonb),
  public.suroy_admin_users(), public.suroy_admin_metrics() from public, anon, authenticated;
grant execute on function public.suroy_admin_save_destination(bigint, jsonb, text[], text[], jsonb),
  public.suroy_admin_users(), public.suroy_admin_metrics() to authenticated;

create table if not exists public.activity_log (
  log_id bigint generated always as identity primary key,
  admin_name text not null,
  action text not null check (action in ('Added', 'Edited', 'Deleted')),
  module text not null,
  description text not null,
  created_at timestamptz not null default now()
);

alter table public.activity_log enable row level security;
revoke all on public.activity_log from public, anon, authenticated;
grant select on public.activity_log to authenticated;
drop policy if exists suroy_activity_log_admin on public.activity_log;
create policy suroy_activity_log_admin on public.activity_log for select to authenticated
  using ((select suroy_private.is_catalog_admin()));

create or replace function suroy_private.log_catalog_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor text;
  label text;
  record_data jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  action_name text := case tg_op when 'INSERT' then 'Added' when 'UPDATE' then 'Edited' else 'Deleted' end;
begin
  if not suroy_private.is_catalog_admin() then return null; end if;
  select coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), u.email, 'Admin')
  into actor from auth.users u where u.id = (select auth.uid());

  label := record_data ->> tg_argv[1];
  insert into public.activity_log (admin_name, action, module, description)
  values (actor, action_name, tg_argv[0], action_name || ' ' || coalesce(label, 'record'));
  return null;
end;
$$;

revoke all on function suroy_private.log_catalog_change() from public, anon, authenticated;

drop trigger if exists suroy_log_catalog on public.destinations;
create trigger suroy_log_catalog after insert or update or delete on public.destinations
  for each row execute function suroy_private.log_catalog_change('Destinations', 'name');
drop trigger if exists suroy_log_catalog on public.categories;
create trigger suroy_log_catalog after insert or update or delete on public.categories
  for each row execute function suroy_private.log_catalog_change('Categories', 'category_name');
drop trigger if exists suroy_log_catalog on public.transportation_options;
create trigger suroy_log_catalog after insert or update or delete on public.transportation_options
  for each row execute function suroy_private.log_catalog_change('Transportation', 'transportation_type');

commit;
