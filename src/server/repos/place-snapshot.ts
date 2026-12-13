import 'server-only'
import { db } from '@/server/db'
import { seatsTaken } from '@/server/repos/fragments'
import type { Visibility } from '@/server/repos/opportunities'
import type { PlaceSnapshot, SnapshotCareerStep, SnapshotCost, SnapshotMentor, SnapshotOpportunity, SnapshotOrg } from '@/lib/match/types'

/**
 * Everything the matching needs about one place, in the student's language. Test organizations,
 * invitations, mentors and career steps only for those who may see them (and then marked).
 */
export async function loadPlaceSnapshot(placeId: string, locale: 'kk' | 'ru', { showDemo }: Visibility): Promise<PlaceSnapshot> {
  const kk = locale === 'kk'
  const sql = db()
  const [opportunities, orgs, mentors, careerSteps, costs, avg] = await Promise.all([
    sql<SnapshotOpportunity[]>`
      select o.id,
             case when ${kk} then coalesce(o.title_kk, o.title_ru) else o.title_ru end as title,
             coalesce(g.name, m.first_name) as "hostName",
             o.kind, o.tags, o.starts_at as "startsAt", o.capacity,
             ${seatsTaken()} as taken,
             coalesce(g.verified_status, m.moderation)::text as "hostStatus",
             o.is_demo as "isDemo"
      from opportunities o
      left join orgs g on g.id = o.org_id
      left join mentors m on m.id = o.mentor_id
      where o.place_id = ${placeId} and o.status = 'published' and (${showDemo} or not o.is_demo)
      order by o.starts_at nulls last`,
    sql<SnapshotOrg[]>`
      select id, name, kind, tags, verified_status::text as status, is_demo as "isDemo"
      from orgs where place_id = ${placeId} and verified_status <> 'blocked' and (${showDemo} or not is_demo)`,
    sql<SnapshotMentor[]>`
      select id, first_name as name,
             case when ${kk} then coalesce(profession_kk, profession_ru) else profession_ru end as profession,
             tags, is_demo as "isDemo"
      from mentors where place_id = ${placeId} and moderation = 'verified' and (${showDemo} or not is_demo)`,
    sql<(Omit<SnapshotCareerStep, 'source'> & { source_name: string; source_url: string | null; as_of: Date })[]>`
      select s.id, case when ${kk} then coalesce(s.role_kk, s.role_ru) else s.role_ru end as role, p.tags,
             s.salary_min as "salaryMin", s.salary_max as "salaryMax", s.is_demo as "isDemo",
             s.source as source_name, s.source_url, s.as_of
      from career_steps s join career_paths p on p.id = s.path_id
      where p.place_id = ${placeId} and (${showDemo} or not p.is_demo)`,
    sql<(Omit<SnapshotCost, 'source'> & { source_name: string; source_url: string | null; as_of: Date })[]>`
      select id, item, amount_min as min, amount_max as max, is_demo as "isDemo", source as source_name, source_url, as_of
      from cost_items where place_id = ${placeId}
      order by is_demo, as_of desc`,
    sql<{ value_text: string; period: string; source_name: string; source_url: string }[]>`
      select value_text, period, source_name, source_url from facts where key = 'temirtau_avg_salary' and place_id = ${placeId}`,
  ])
  const day = (d: Date) => d.toISOString().slice(0, 10)
  const a = avg[0]
  return {
    opportunities: [...opportunities],
    orgs: [...orgs],
    mentors: [...mentors],
    careerSteps: careerSteps.map(({ source_name, source_url, as_of, ...s }) => ({ ...s, source: { name: source_name, url: source_url, asOf: day(as_of) } })),
    costs: costs.map(({ source_name, source_url, as_of, ...k }) => ({ ...k, source: { name: source_name, url: source_url, asOf: day(as_of) } })),
    avgSalary: a
      ? { value: Number(a.value_text.replace(/\D/g, '')), period: a.period, source: { name: a.source_name, url: a.source_url } }
      : null,
  }
}
