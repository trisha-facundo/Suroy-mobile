begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-photos', 'profile-photos', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists suroy_own_profile_photo on storage.objects;
create policy suroy_own_profile_photo
  on storage.objects for all to authenticated
  using (bucket_id = 'profile-photos' and name = (select auth.uid())::text || '/avatar')
  with check (bucket_id = 'profile-photos' and name = (select auth.uid())::text || '/avatar');

-- Restrict any existing bucket-wide policy to the owner for this bucket.
drop policy if exists suroy_profile_photo_private on storage.objects;
create policy suroy_profile_photo_private
  on storage.objects as restrictive for all to anon, authenticated
  using (bucket_id <> 'profile-photos' or name = (select auth.uid())::text || '/avatar')
  with check (bucket_id <> 'profile-photos' or name = (select auth.uid())::text || '/avatar');

commit;
