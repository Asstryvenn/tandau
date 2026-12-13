import 'server-only'
import { db } from '@/server/db'
import { computeMetrics, type Metrics, type MetricsInput } from '@/lib/metrics/metrics'

export type PlaceMetrics = { real: Metrics; demo: Metrics; computedAt: Date }

/** Real and test data are counted apart: the jury's demo clicks never inflate the real numbers. */
export async function loadPlaceMetrics(placeId: string, now = new Date()): Promise<PlaceMetrics> {
  const sql = db()
  const [sessions, bookings, open] = await Promise.all([
    sql<{ baselineContacts: number; createdAt: Date; isDemo: boolean }[]>`
      select baseline_contacts as "baselineContacts", created_at as "createdAt", is_demo as "isDemo"
      from student_sessions where place_id = ${placeId}`,
    sql<(MetricsInput['bookings'][number] & { isDemo: boolean })[]>`
      select b.status::text as status, b.session_id as "sessionId", b.org_completed_at as "completedAt",
             f.would_invite_again as "orgInvitedAgain", b.is_demo as "isDemo"
      from bookings b
      join opportunities o on o.id = b.opportunity_id
      left join feedback f on f.booking_id = b.id and f.author = 'org'
      where o.place_id = ${placeId}`,
    sql<{ isDemo: boolean; n: number }[]>`
      select o.is_demo as "isDemo", count(*)::int as n
      from opportunities o
      left join orgs g on g.id = o.org_id
      left join mentors m on m.id = o.mentor_id
      where o.place_id = ${placeId} and o.status = 'published'
        and (o.starts_at is null or o.starts_at > now())
        and coalesce(g.verified_status, m.moderation) = 'verified'
      group by o.is_demo`,
  ])
  const part = (demo: boolean): Metrics =>
    computeMetrics(
      {
        sessions: sessions.filter((s) => s.isDemo === demo),
        bookings: bookings.filter((b) => b.isDemo === demo),
        openOpportunities: open.find((o) => o.isDemo === demo)?.n ?? 0,
      },
      now,
    )
  return { real: part(false), demo: part(true), computedAt: now }
}
