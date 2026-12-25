-- STEP 2 of 2. Run right after the new version is live with SUPABASE_SERVICE_ROLE_KEY set.
-- The old version stops working the moment this runs.
drop policy if exists "dbo_app_state_access" on public.dbo_app_state;
drop policy if exists "dbo_students_access" on public.dbo_students;
drop policy if exists "dbo_push_subs_access" on public.dbo_push_subscriptions;
drop policy if exists "dbo_cron_logs_read" on public.dbo_cron_logs;

revoke all on table public.dbo_app_state from anon, authenticated;
revoke all on table public.dbo_students from anon, authenticated;
revoke all on table public.dbo_push_subscriptions from anon, authenticated;
revoke all on table public.dbo_cron_logs from anon, authenticated;

-- Slip photos still open by their full address, but nobody can list or upload them from outside
drop policy if exists "dbo_slips_public_read" on storage.objects;
drop policy if exists "dbo_slips_upload" on storage.objects;
