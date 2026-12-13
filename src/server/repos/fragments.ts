import 'server-only'
import { db } from '@/server/db'

/*
 * SQL pieces several repositories share, so a rule lives in one place. Each expects the
 * aliases the queries already use: `o` for opportunities, `g` for orgs and `m` for mentors
 * (both left-joined). book_opportunity() in supabase/migrations repeats the seat rule in SQL;
 * tests/db/seats.test.ts checks that every screen and the function agree.
 */

/** Seats taken on invitation `o`: bookings that are requested, have a proposed time or are confirmed. */
export const seatsTaken = () =>
  db()`(select count(*)::int from bookings b where b.opportunity_id = o.id and b.status in ('requested', 'time_proposed', 'confirmed'))`

/** Invitation `o` can be booked now: published, not in the past, its host (`g` or `m`) verified. */
export const isOpen = () =>
  db()`o.status = 'published' and (o.starts_at is null or o.starts_at > now()) and coalesce(g.verified_status, m.moderation) = 'verified'`

/** Invitation `o` (and its host `g` or `m`) is real, or the viewer may see test data. */
export const visible = (demo: boolean) => db()`(${demo} or (not o.is_demo and not coalesce(g.is_demo, m.is_demo, false)))`
