import 'server-only'
import { db } from '@/server/db'

/**
 * Opportunities a student can actually book now: published, not in the past,
 * hosted by a verified organization or an approved mentor. Test (demo) records
 * are never counted: the home page says these were checked by the team.
 */
export async function countOpenOpportunities(placeId: string): Promise<number> {
  const [row] = await db()<{ n: number }[]>`
    select count(*)::int as n
    from opportunities o
    left join orgs g on g.id = o.org_id
    left join mentors m on m.id = o.mentor_id
    where o.place_id = ${placeId}
      and o.status = 'published'
      and not o.is_demo
      and (o.starts_at is null or o.starts_at > now())
      and coalesce(g.verified_status, m.moderation) = 'verified'`
  return row?.n ?? 0
}
