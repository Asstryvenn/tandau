import 'server-only'
import { db } from '@/server/db'
import { HOME_PLACE } from '@/lib/calc/places'
import { invitationUnavailability, rankRelatedInvitations } from '@/lib/related-invitations'
import { pickLessonInvitations } from '@/lib/lesson'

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

export type OpportunityCard = {
  id: string
  kind: string
  title: string
  description: string | null
  taskBrief: string | null
  groupReview: boolean
  tags: string[]
  startsAt: Date | null
  durationMinutes: number
  capacity: number
  seatsLeft: number
  locationText: string | null
  groupFormat: string
  minAge: number
  isDemo: boolean
  hostName: string
  hostFirstName: string | null
  hostKind: 'org' | 'mentor'
  complaintChannel: string | null
}

function cardQuery(locale: 'kk' | 'ru', includePast = false) {
  const kk = locale === 'kk'
  return db()`
    select o.id, o.kind::text as kind,
           ${includePast ? db()`o.status, o.place_id as "placeId",` : db()``}
           case when ${kk} then coalesce(o.title_kk, o.title_ru) else o.title_ru end as title,
           case when ${kk} then coalesce(o.description_kk, o.description_ru) else o.description_ru end as description,
           o.task_brief as "taskBrief", o.group_review as "groupReview", o.tags, o.starts_at as "startsAt", o.duration_minutes as "durationMinutes",
           o.capacity,
           o.capacity - (select count(*)::int from bookings b where b.opportunity_id = o.id
                          and b.status in ('requested', 'time_proposed', 'confirmed')) as "seatsLeft",
           o.location_text as "locationText", o.group_format as "groupFormat", o.min_age as "minAge", o.is_demo as "isDemo",
           coalesce(g.name, m.first_name) as "hostName",
           coalesce(g.host_first_name, m.first_name) as "hostFirstName",
           case when g.id is not null then 'org' else 'mentor' end as "hostKind",
           g.complaint_channel as "complaintChannel"
    from opportunities o
    left join orgs g on g.id = o.org_id
    left join mentors m on m.id = o.mentor_id
    where coalesce(g.verified_status, m.moderation) = 'verified'
      and (${includePast} or (o.starts_at is null or o.starts_at > now()))
      and (o.status = 'published' or (${includePast} and o.status = 'closed'))`
}

/** What a student can book now, soonest first; real before test data on the same day. */
export async function listOpenOpportunities(placeId: string, locale: 'kk' | 'ru'): Promise<OpportunityCard[]> {
  return db()<OpportunityCard[]>`
    ${cardQuery(locale)} and o.place_id = ${placeId}
    order by o.starts_at nulls last, o.is_demo`
}

export async function listLessonInvitations(locale: 'kk' | 'ru') {
  const rows = await db()<OpportunityCard[]>`
    ${cardQuery(locale)} and o.place_id = ${HOME_PLACE} and g.accepts_teens
      and not g.is_demo and not o.is_demo and o.group_format = 'group' and o.starts_at is not null
    order by o.starts_at, o.id`
  return pickLessonInvitations(rows).map(({ id, title, hostName, startsAt, seatsLeft, minAge }) =>
    ({ id, title, hostName, startsAt, seatsLeft, minAge }))
}

/** One invitation; null if it is not (or no longer) open. */
export async function getOpenOpportunity(id: string, locale: 'kk' | 'ru'): Promise<OpportunityCard | null> {
  const [row] = await db()<OpportunityCard[]>`${cardQuery(locale)} and o.id = ${id}`
  return row ?? null
}

export async function getInvitationAvailability(id: string, locale: 'kk' | 'ru') {
  const [row] = await db()<(OpportunityCard & { status: string; placeId: string })[]>`
    ${cardQuery(locale, true)} and o.id = ${id}`
  if (!row) return null
  const { status, placeId, ...invitation } = row
  const reason = invitationUnavailability({ ...invitation, status }, Date.now())
  if (!reason) return { opportunity: invitation, reason: null, alternatives: [] }
  const alternatives = rankRelatedInvitations(await listOpenOpportunities(placeId, locale), invitation, {
    exclude: new Set([id]),
    includeDemo: invitation.isDemo,
  }).map(({ id, title, hostName, startsAt, seatsLeft, isDemo }) => ({ id, title, hostName, startsAt, seatsLeft, isDemo }))
  return { opportunity: null, reason, alternatives }
}
