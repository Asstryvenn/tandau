-- Data minimisation: a student session nobody opened for 180 days is deleted with
-- everything tied to it (conditions, bookings, feedback; complaints keep no link).
-- Also drops stale sign-in links and old rate-limit windows.
create or replace function purge_expired()
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $$
declare
  result jsonb := '{}'::jsonb;
  n int;
begin
  delete from student_sessions where expires_at < now(); get diagnostics n = row_count; result := result || jsonb_build_object('student_sessions', n);
  delete from org_access_tokens where expires_at < now(); get diagnostics n = row_count; result := result || jsonb_build_object('org_access_tokens', n);
  delete from telegram_links where expires_at < now(); get diagnostics n = row_count; result := result || jsonb_build_object('telegram_links', n);
  delete from rate_limits where window_start < now() - interval '2 days'; get diagnostics n = row_count; result := result || jsonb_build_object('rate_limits', n);
  return result;
end;
$$;
revoke all on function purge_expired() from public, anon, authenticated;

-- Daily at 03:17 Temirtau time (22:17 UTC). Only where pg_cron exists (Supabase); local PGlite skips it.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('tandau-purge-expired', '17 22 * * *', 'select public.purge_expired()');
  end if;
end;
$$;
