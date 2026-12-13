import 'server-only'
import { db } from '@/server/db'
import { HttpError } from '@/server/http'
import type { FeedbackInput } from '@/lib/validation/booking'

/**
 * One feedback per side per booking, only after the host marked the meeting as held.
 * The student's booking must be theirs; the host's, their organization's. Anything else is 404.
 */
export async function saveFeedback(who: { sessionId: string } | { orgId: string }, input: FeedbackInput): Promise<void> {
  const [b] =
    'sessionId' in who
      ? await db()<{ status: string }[]>`select status::text as status from bookings where id = ${input.bookingId} and session_id = ${who.sessionId}`
      : await db()<{ status: string }[]>`
          select b.status::text as status from bookings b join opportunities o on o.id = b.opportunity_id
          where b.id = ${input.bookingId} and o.org_id = ${who.orgId}`
  if (!b) throw new HttpError(404, 'not_found')
  if (b.status !== 'completed') throw new HttpError(409, 'not_completed')
  const rows =
    input.author === 'student'
      ? await db()`
          insert into feedback (booking_id, author, rating, learned, liked, barrier)
          values (${input.bookingId}, 'student', ${input.rating}, ${input.learned ?? null}, ${input.liked ?? null}, ${input.barrier ?? null})
          on conflict (booking_id, author) do nothing returning id`
      : await db()`
          insert into feedback (booking_id, author, would_invite_again, learned)
          values (${input.bookingId}, 'org', ${input.wouldInviteAgain}, ${input.learned ?? null})
          on conflict (booking_id, author) do nothing returning id`
  if (!rows.length) throw new HttpError(409, 'already_sent')
}
