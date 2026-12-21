begin;

create or replace function public.assign_suroy_signup_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb)
    || '{"suroy_role": "traveler"}'::jsonb;
  return new;
end;
$$;

drop trigger if exists assign_suroy_signup_role on auth.users;
create trigger assign_suroy_signup_role
before insert on auth.users
for each row execute function public.assign_suroy_signup_role();

revoke all on function public.assign_suroy_signup_role() from public, anon, authenticated;

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || '{"suroy_role": "traveler"}'::jsonb
where coalesce(raw_app_meta_data ->> 'suroy_role', '') not in ('traveler', 'admin');

commit;
