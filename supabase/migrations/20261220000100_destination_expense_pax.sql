begin;

alter table public.destination_expenses
  add column pax_count integer check (pax_count > 0);

-- Use a separate RPC so clients cannot silently discard pax counts on an older schema.
create or replace function public.suroy_admin_save_destination_with_pax(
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
  insert into public.destination_expenses (destination_id, expense_type, estimated_amount_php, charge_basis, pax_count, description)
  select saved_id, e.expense_type, e.estimated_amount_php, e.charge_basis, e.pax_count, e.description
  from jsonb_to_recordset(p_expenses) as e(
    expense_type text, estimated_amount_php numeric, charge_basis text, pax_count integer, description text
  );

end;
$save_destination$;

revoke all on function public.suroy_admin_save_destination_with_pax(bigint, jsonb, text[], text[], jsonb)
  from public, anon, authenticated;
grant execute on function public.suroy_admin_save_destination_with_pax(bigint, jsonb, text[], text[], jsonb)
  to authenticated;

notify pgrst, 'reload schema';

commit;
