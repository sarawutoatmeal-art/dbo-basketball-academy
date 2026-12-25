-- DBO Basketball Academy - Slips Storage Bucket & Audit Helpers (2026-12-15)
-- Idempotent migration for payment slip object storage instead of bloated inline Base64 state snapshots

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dbo-slips',
  'dbo-slips',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dbo_slips_public_read" on storage.objects;
create policy "dbo_slips_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'dbo-slips');

drop policy if exists "dbo_slips_upload" on storage.objects;
create policy "dbo_slips_upload"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'dbo-slips');
