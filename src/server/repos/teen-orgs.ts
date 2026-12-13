import 'server-only'
import { db } from '@/server/db'
import { seatsTaken } from '@/server/repos/fragments'
import type { LessonOrg } from '@/lib/lesson'
import type { Visibility } from '@/server/repos/opportunities'

export type TeenOrg = LessonOrg & { kind: string; address: string | null; lat: number | null; lng: number | null }

/**
 * Organizations of a place with the seats left in their open invitations.
 * Blocked ones are never returned, test ones only to those who may see them; the lesson and
 * the map filter the rest by status themselves.
 */
export async function listTeenOrgs(placeId: string, { showDemo }: Visibility): Promise<TeenOrg[]> {
  return db()<TeenOrg[]>`
    select g.id, g.name, g.kind, g.verified_status::text as status, g.accepts_teens as "acceptsTeens", g.is_demo as "isDemo",
           g.address_text as address, g.lat, g.lng,
           coalesce((select sum(o.capacity - ${seatsTaken()})::int
                     from opportunities o
                     where o.org_id = g.id and o.status = 'published' and (o.starts_at is null or o.starts_at > now())), 0) as "openSlots"
    from orgs g
    where g.place_id = ${placeId} and g.verified_status <> 'blocked' and (${showDemo} or not g.is_demo)
    order by g.is_demo, g.name`
}
