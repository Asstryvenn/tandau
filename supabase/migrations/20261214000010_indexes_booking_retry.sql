-- Hardening (Жанәділ, 14.12): indexes for the queries the app runs, and a safe retry in book_opportunity.
-- No new tables: RLS stays as it is (enabled everywhere, nothing granted to anon/authenticated).

-- Seats left and the cascade when an invitation is deleted (reset_demo): bookings of one invitation, any status.
create index if not exists bookings_opportunity_status_idx on bookings (opportunity_id, status);
-- Employer cabinet: invitations (and through them bookings) of one organization; cascade from orgs.
create index if not exists opportunities_org_idx on opportunities (org_id);
create index if not exists opportunities_mentor_idx on opportunities (mentor_id) where mentor_id is not null;
-- Telegram /stop and replies find the organization by its chat.
create index if not exists orgs_telegram_chat_idx on orgs (telegram_chat_id) where telegram_chat_id is not null;
-- "Delete my data" and the nightly purge set complaints.session_id to null.
create index if not exists complaints_session_idx on complaints (session_id) where session_id is not null;

-- Same as 20261213000005_booking.sql, plus: the idempotency key is checked again after the lock.
-- Two requests with the same key (double tap, offline queue + manual retry) used to both pass the
-- first check; the second then waited for the lock and answered 409 already_booked instead of the
-- booking the first one made. Under READ COMMITTED each statement sees rows committed before it,
-- so the second check finds the first request's booking.
create or replace function book_opportunity(
  p_opportunity uuid,
  p_session uuid,
  p_key uuid,
  p_nickname text,
  p_parent_hash text,
  p_parent_expires timestamptz
)
returns table (booking_id uuid, error text)
language plpgsql
set search_path = public, pg_temp
as $$
declare
  o record;
  existing record;
  taken int;
  session_demo boolean;
  new_id uuid;
begin
  -- Same request again (double tap, retry on a bad network): same booking.
  select b.id, b.session_id into existing from bookings b where b.idempotency_key = p_key;
  if found then
    if existing.session_id = p_session then
      return query select existing.id, null::text;
    else
      return query select null::uuid, 'conflict'::text;
    end if;
    return;
  end if;

  select op.id, op.capacity, op.starts_at, op.status, op.is_demo,
         coalesce(g.verified_status, m.moderation) as host_status
    into o
    from opportunities op
    left join orgs g on g.id = op.org_id
    left join mentors m on m.id = op.mentor_id
   where op.id = p_opportunity
     for update of op;
  if not found or o.status <> 'published' or o.host_status <> 'verified' then
    return query select null::uuid, 'not_found'::text; return;
  end if;

  -- The same key may have been committed by a parallel request while this one waited for the lock.
  select b.id, b.session_id into existing from bookings b where b.idempotency_key = p_key;
  if found then
    if existing.session_id = p_session then
      return query select existing.id, null::text;
    else
      return query select null::uuid, 'conflict'::text;
    end if;
    return;
  end if;

  if o.starts_at is not null and o.starts_at <= now() then
    return query select null::uuid, 'slot_past'::text; return;
  end if;

  select b.id into existing from bookings b
   where b.opportunity_id = p_opportunity and b.session_id = p_session
     and b.status in ('requested', 'time_proposed', 'confirmed');
  if found then
    return query select null::uuid, 'already_booked'::text; return;
  end if;

  select count(*) into taken from bookings b
   where b.opportunity_id = p_opportunity and b.status in ('requested', 'time_proposed', 'confirmed');
  if taken >= o.capacity then
    return query select null::uuid, 'capacity_full'::text; return;
  end if;

  select s.is_demo into session_demo from student_sessions s where s.id = p_session;
  begin
    insert into bookings (opportunity_id, session_id, idempotency_key, nickname, parent_token_hash, parent_token_expires_at, is_demo)
    values (p_opportunity, p_session, p_key, p_nickname, p_parent_hash, p_parent_expires, o.is_demo or coalesce(session_demo, false))
    returning id into new_id;
  exception when unique_violation then
    -- The same key used at the same moment for another invitation: an answer, not a 500.
    return query select null::uuid, 'conflict'::text; return;
  end;
  return query select new_id, null::text;
end;
$$;
revoke all on function book_opportunity(uuid, uuid, uuid, text, text, timestamptz) from public, anon, authenticated;
