-- Requires the mobile catalog migration and the dashboard's existing coordinate columns.
begin;

grant select (latitude, longitude) on public.destinations to anon, authenticated;

-- Keep the existing view column order and append the two coordinates.
create or replace view public.mobile_destination_catalog with (security_invoker = true) as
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
         from public.transportation_options t where t.destination_id = d.destination_id), '[]'::jsonb) as transportation,
       d.latitude, d.longitude
from public.destinations d
left join public.categories c on c.category_id = d.category_id
where d.is_published;

commit;
