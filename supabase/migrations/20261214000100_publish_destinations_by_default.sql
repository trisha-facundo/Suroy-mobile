begin;

alter table public.destinations alter column is_published set default true;

update public.destinations
set is_published = true
where not is_published;

commit;
