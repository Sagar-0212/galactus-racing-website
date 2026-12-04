-- Image bucket for the dashboard's uploads. Public read (the site shows the photos), admin-only writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'image/avif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets serve files by URL without a select policy; no list policy for anon (can't browse the bucket).
create policy "Admins can upload images" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-images' and (select public.is_admin()));
create policy "Admins can replace images" on storage.objects for update to authenticated
  using (bucket_id = 'site-images' and (select public.is_admin()))
  with check (bucket_id = 'site-images' and (select public.is_admin()));
create policy "Admins can delete images" on storage.objects for delete to authenticated
  using (bucket_id = 'site-images' and (select public.is_admin()));
-- Upload with upsert needs select on the object for admins.
create policy "Admins can see images" on storage.objects for select to authenticated
  using (bucket_id = 'site-images' and (select public.is_admin()));
