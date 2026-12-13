-- Telegram notifications for hosts. The bot writes in the language of the cabinet the host linked it from.
alter table orgs add column telegram_lang text check (telegram_lang in ('kk', 'ru'));

-- The start code is kept only as HMAC (like every other link secret) and lives one hour.
alter table telegram_links add column lang text not null default 'ru' check (lang in ('kk', 'ru'));

-- update_id is only needed to drop Telegram's retries: a week is plenty.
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
  delete from telegram_updates where processed_at < now() - interval '7 days'; get diagnostics n = row_count; result := result || jsonb_build_object('telegram_updates', n);
  delete from rate_limits where window_start < now() - interval '2 days'; get diagnostics n = row_count; result := result || jsonb_build_object('rate_limits', n);
  return result;
end;
$$;
revoke all on function purge_expired() from public, anon, authenticated;
