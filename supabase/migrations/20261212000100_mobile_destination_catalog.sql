-- Review against the shared admin schema before applying. Requires the existing catalog tables,
-- suroy_private.is_catalog_admin(), and the admin dashboard's facilities/storage setup.
begin;

alter table public.destinations
  add column if not exists is_published boolean not null default false,
  add column if not exists is_popular boolean not null default false;

alter table public.transportation_options
  add column if not exists boarding_location text;

create index if not exists suroy_mobile_published_destination_idx
  on public.destinations (destination_id) where is_published;
create index if not exists suroy_mobile_transport_destination_idx
  on public.transportation_options (destination_id);

-- Restrictive policies also apply when an older permissive read/write policy exists.
alter table public.destinations enable row level security;
create policy suroy_mobile_destination_public_read on public.destinations
  for select to anon, authenticated using (is_published);
create policy suroy_mobile_destination_guest_visibility on public.destinations
  as restrictive for select to anon using (is_published);
create policy suroy_mobile_destination_account_visibility on public.destinations
  as restrictive for select to authenticated
  using (is_published or (select suroy_private.is_catalog_admin()));

do $catalog$
declare
  table_name text;
begin
  foreach table_name in array array['destinations', 'categories', 'activities', 'facilities',
    'destination_activities', 'destination_facilities', 'destination_expenses', 'transportation_options'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke insert, update, delete on public.%I from public, anon', table_name);
    execute format('revoke truncate on public.%I from public, anon, authenticated', table_name);
    execute format('create policy suroy_mobile_catalog_guest_insert on public.%I as restrictive for insert to anon with check (false)', table_name);
    execute format('create policy suroy_mobile_catalog_guest_update on public.%I as restrictive for update to anon using (false) with check (false)', table_name);
    execute format('create policy suroy_mobile_catalog_guest_delete on public.%I as restrictive for delete to anon using (false)', table_name);
    execute format('create policy suroy_mobile_admin_insert on public.%I as restrictive for insert to authenticated with check ((select suroy_private.is_catalog_admin()))', table_name);
    execute format('create policy suroy_mobile_admin_update on public.%I as restrictive for update to authenticated using ((select suroy_private.is_catalog_admin())) with check ((select suroy_private.is_catalog_admin()))', table_name);
    execute format('create policy suroy_mobile_admin_delete on public.%I as restrictive for delete to authenticated using ((select suroy_private.is_catalog_admin()))', table_name);
  end loop;

  foreach table_name in array array['destination_activities', 'destination_facilities',
    'destination_expenses', 'transportation_options'] loop
    execute format('create policy suroy_mobile_child_public_read on public.%1$I for select to anon, authenticated using (exists (select 1 from public.destinations d where d.destination_id = %1$I.destination_id and d.is_published))', table_name);
    execute format('create policy suroy_mobile_child_guest_visibility on public.%1$I as restrictive for select to anon using (exists (select 1 from public.destinations d where d.destination_id = %1$I.destination_id and d.is_published))', table_name);
    execute format('create policy suroy_mobile_child_account_visibility on public.%1$I as restrictive for select to authenticated using ((select suroy_private.is_catalog_admin()) or exists (select 1 from public.destinations d where d.destination_id = %1$I.destination_id and d.is_published))', table_name);
  end loop;
end;
$catalog$;

create policy suroy_mobile_category_names on public.categories for select to anon, authenticated using (true);
create policy suroy_mobile_activity_names on public.activities for select to anon, authenticated using (true);
create policy suroy_mobile_facility_names on public.facilities for select to anon, authenticated using (true);

grant select (destination_id, name, category_id, barangay, description, image_url, entrance_fee,
  operating_hours, contact_information, featured, is_published, is_popular) on public.destinations to anon, authenticated;
grant select (category_id, category_name) on public.categories to anon, authenticated;
grant select (activity_id, activity_name) on public.activities to anon, authenticated;
grant select (facility_id, facility_name) on public.facilities to anon, authenticated;
grant select (destination_id, activity_id) on public.destination_activities to anon, authenticated;
grant select (destination_id, facility_id) on public.destination_facilities to anon, authenticated;
grant select (transportation_id, destination_id, transportation_type, fare_min_php, fare_max_php,
  estimated_minutes, boarding_location) on public.transportation_options to anon, authenticated;
grant update (is_published, is_popular) on public.destinations to authenticated;
grant insert (boarding_location), update (boarding_location) on public.transportation_options to authenticated;

create view public.mobile_destination_catalog with (security_invoker = true) as
select d.destination_id, d.destination_id::text as id, d.name, c.category_name, d.barangay,
       d.description, d.image_url, d.entrance_fee, d.operating_hours, d.contact_information,
       d.featured, d.is_popular,
       array(select a.activity_name::text from public.destination_activities da
             join public.activities a on a.activity_id = da.activity_id
             where da.destination_id = d.destination_id order by a.activity_name) as activities,
       array(select f.facility_name::text from public.destination_facilities df
             join public.facilities f on f.facility_id = df.facility_id
             where df.destination_id = d.destination_id order by f.facility_name) as facilities,
       coalesce((select jsonb_agg(jsonb_build_object(
         'transportation_type', t.transportation_type, 'fare_min_php', t.fare_min_php,
         'fare_max_php', t.fare_max_php, 'estimated_minutes', t.estimated_minutes,
         'boarding_location', t.boarding_location) order by t.transportation_id)
         from public.transportation_options t where t.destination_id = d.destination_id), '[]'::jsonb) as transportation
from public.destinations d
left join public.categories c on c.category_id = d.category_id
where d.is_published;

revoke all on public.mobile_destination_catalog from public, anon, authenticated;
grant select on public.mobile_destination_catalog to anon, authenticated;

-- Reuse the existing public photo bucket. Constrain writes without changing other buckets.
create policy suroy_mobile_destination_image_insert on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'destination-images' or (select suroy_private.is_catalog_admin()));
create policy suroy_mobile_destination_image_update on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'destination-images' or (select suroy_private.is_catalog_admin()))
  with check (bucket_id <> 'destination-images' or (select suroy_private.is_catalog_admin()));
create policy suroy_mobile_destination_image_delete on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'destination-images' or (select suroy_private.is_catalog_admin()));
create policy suroy_mobile_destination_image_guest_insert on storage.objects as restrictive for insert to anon
  with check (bucket_id <> 'destination-images');
create policy suroy_mobile_destination_image_guest_update on storage.objects as restrictive for update to anon
  using (bucket_id <> 'destination-images') with check (bucket_id <> 'destination-images');
create policy suroy_mobile_destination_image_guest_delete on storage.objects as restrictive for delete to anon
  using (bucket_id <> 'destination-images');

commit;
