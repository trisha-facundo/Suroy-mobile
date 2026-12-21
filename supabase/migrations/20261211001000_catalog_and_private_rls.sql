begin;

-- Check the database-managed role so catalog access changes take effect immediately.
create schema if not exists suroy_private;
revoke all on schema suroy_private from public, anon, authenticated;
grant usage on schema suroy_private to authenticated;

create or replace function suroy_private.is_catalog_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users as u
    where u.id = (select auth.uid())
      and u.raw_app_meta_data ->> 'suroy_role' = 'admin'
  );
$$;

revoke all on function suroy_private.is_catalog_admin() from public, anon, authenticated;
grant execute on function suroy_private.is_catalog_admin() to authenticated;

-- Guests and signed-in users can browse the catalog. Only admins can write it.
do $$
declare
  catalog_table text;
begin
  foreach catalog_table in array array[
    'destinations', 'categories', 'activities', 'destination_activities',
    'transportation_options', 'destination_expenses', 'destination_nearby'
  ] loop
    execute format('alter table public.%I enable row level security', catalog_table);
    execute format('revoke all on public.%I from public, anon, authenticated', catalog_table);
    execute format('grant select on public.%I to anon, authenticated', catalog_table);
    execute format('grant insert, update, delete on public.%I to authenticated', catalog_table);

    execute format('drop policy if exists suroy_catalog_read on public.%I', catalog_table);
    execute format('drop policy if exists suroy_catalog_admin on public.%I', catalog_table);
    execute format('drop policy if exists suroy_catalog_insert_admin_only on public.%I', catalog_table);
    execute format('drop policy if exists suroy_catalog_update_admin_only on public.%I', catalog_table);
    execute format('drop policy if exists suroy_catalog_delete_admin_only on public.%I', catalog_table);

    execute format(
      'create policy suroy_catalog_read on public.%I for select to anon, authenticated using (true)',
      catalog_table
    );
    execute format(
      'create policy suroy_catalog_admin on public.%I for all to authenticated
       using ((select suroy_private.is_catalog_admin()))
       with check ((select suroy_private.is_catalog_admin()))',
      catalog_table
    );
    -- Restrictive policies prevent older permissive policies from granting writes to travelers.
    execute format(
      'create policy suroy_catalog_insert_admin_only on public.%I as restrictive for insert to authenticated
       with check ((select suroy_private.is_catalog_admin()))',
      catalog_table
    );
    execute format(
      'create policy suroy_catalog_update_admin_only on public.%I as restrictive for update to authenticated
       using ((select suroy_private.is_catalog_admin()))
       with check ((select suroy_private.is_catalog_admin()))',
      catalog_table
    );
    execute format(
      'create policy suroy_catalog_delete_admin_only on public.%I as restrictive for delete to authenticated
       using ((select suroy_private.is_catalog_admin()))',
      catalog_table
    );
  end loop;
end;
$$;

-- Keep the existing grants and owner policies for these tables.
-- The additional restriction also applies if an older policy allows broader access.
do $$
declare
  private_table text;
begin
  foreach private_table in array array['profiles', 'favorites', 'trips', 'budget_plans'] loop
    execute format('alter table public.%I enable row level security', private_table);
    execute format('revoke all on public.%I from public, anon', private_table);
    execute format('drop policy if exists suroy_owner_only on public.%I', private_table);
    execute format(
      'create policy suroy_owner_only on public.%I as restrictive for all to authenticated
       using (user_id = (select auth.uid()))
       with check (user_id = (select auth.uid()))',
      private_table
    );
  end loop;
end;
$$;

alter table public.trip_destinations enable row level security;
revoke all on public.trip_destinations from public, anon;
drop policy if exists suroy_owner_only on public.trip_destinations;
create policy suroy_owner_only on public.trip_destinations
  as restrictive for all to authenticated
  using (exists (
    select 1 from public.trips as t
    where t.id = trip_destinations.trip_id and t.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.trips as t
    where t.id = trip_destinations.trip_id and t.user_id = (select auth.uid())
  ));

alter table public.budget_expenses enable row level security;
revoke all on public.budget_expenses from public, anon;
drop policy if exists suroy_owner_only on public.budget_expenses;
create policy suroy_owner_only on public.budget_expenses
  as restrictive for all to authenticated
  using (exists (
    select 1 from public.budget_plans as p
    where p.budget_plan_id = budget_expenses.budget_plan_id
      and p.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.budget_plans as p
    where p.budget_plan_id = budget_expenses.budget_plan_id
      and p.user_id = (select auth.uid())
  ));

commit;
