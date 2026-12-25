-- STEP 1 of 2. Safe to run at any time, before the new version is deployed.
-- Counts login attempts in the database, so every server instance shares one count.
create table if not exists public.dbo_rate_limits (
  key text primary key,
  hits integer not null,
  reset_at timestamptz not null
);
alter table public.dbo_rate_limits enable row level security;
revoke all on table public.dbo_rate_limits from anon, authenticated;
grant all privileges on table public.dbo_rate_limits to service_role;

create or replace function public.dbo_hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_hits integer;
begin
  delete from public.dbo_rate_limits where reset_at < now() - interval '2 days';

  insert into public.dbo_rate_limits as r (key, hits, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update
    set hits = case when r.reset_at < now() then 1 else r.hits + 1 end,
        reset_at = case when r.reset_at < now() then excluded.reset_at else r.reset_at end
  returning hits into v_hits;

  return v_hits <= p_max;
end;
$$;
revoke execute on function public.dbo_hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.dbo_hit_rate_limit(text, integer, integer) to service_role;
