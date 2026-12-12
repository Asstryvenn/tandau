-- Booking in one statement: the opportunity row is locked, so two students
-- cannot take the last seat at the same time. Returns the booking id or an
-- error code; never raises for expected cases.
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
  insert into bookings (opportunity_id, session_id, idempotency_key, nickname, parent_token_hash, parent_token_expires_at, is_demo)
  values (p_opportunity, p_session, p_key, p_nickname, p_parent_hash, p_parent_expires, o.is_demo or coalesce(session_demo, false))
  returning id into new_id;
  return query select new_id, null::text;
end;
$$;
revoke all on function book_opportunity(uuid, uuid, uuid, text, text, timestamptz) from public, anon, authenticated;
