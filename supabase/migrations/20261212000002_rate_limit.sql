-- Fixed-window rate limit kept in Postgres: works the same on every Vercel instance.
-- Returns true while the caller is within the limit for the current window.
create or replace function hit_rate_limit(p_key text, p_limit int, p_window_sec int)
returns boolean
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_sec) * p_window_sec);
  v_count int;
begin
  insert into rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into v_count;

  -- Old windows of this key are no longer needed.
  delete from rate_limits where key = p_key and window_start < v_window;

  return v_count <= p_limit;
end;
$$;

-- Supabase exposes public functions over its REST API; only the server may call this one.
revoke all on function hit_rate_limit(text, int, int) from public, anon, authenticated;
