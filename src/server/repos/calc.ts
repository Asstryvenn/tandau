import 'server-only'
import { db } from '@/server/db'
import { assertCanTouch, type StaffRole } from '@/server/auth'
import { HttpError } from '@/server/http'
import { COST_ITEMS, type CostItem, type CostLine, type Industry, type PlaceCalcData } from '@/lib/calc/calc'
import type { CareerPathInput } from '@/lib/validation/calc'

const day = (d: Date) => d.toISOString().slice(0, 10)

type CostRow = { item: CostItem; amount_min: number; amount_max: number; source: string; source_url: string | null; as_of: Date; basis: string | null; is_demo: boolean }
type WageRow = { industry: Industry; measure: 'median' | 'mean'; amount: number; period: string; source: string; source_url: string; as_of: Date; geo_level: 'city' | 'region' | 'country' }

export type WageStat = { industry: Industry; measure: 'median' | 'mean'; amount: number; period: string; geo: 'city' | 'region' | 'country'; source: { name: string; url: string; asOf: string } }
export type CareerStep = { year: 1 | 3 | 5; role: string; salaryMin: number | null; salaryMax: number | null; source: { name: string; url: string | null; asOf: string }; isDemo: boolean }
export type CareerPath = { id: string; title: string; industry: Industry | null; tags: string[]; isDemo: boolean; steps: CareerStep[] }

/** Costs, the industry median and (when the team has it) a starting salary told by an employer. Real rows before test rows. */
export async function loadCalcData(placeId: string, industry: Industry, locale: 'kk' | 'ru', demo = false): Promise<PlaceCalcData> {
  const kk = locale === 'kk'
  const sql = db()
  const [costs, wages, starts] = await Promise.all([
    sql<CostRow[]>`
      select item, amount_min, amount_max, source, source_url, as_of, is_demo,
             case when ${kk} then coalesce(basis_kk, basis_ru) else basis_ru end as basis
      from cost_items where place_id = ${placeId} and (${demo} or not is_demo) order by is_demo, as_of desc`,
    sql<WageRow[]>`
      select industry, measure, amount, period, source, source_url, as_of, geo_level
      from wage_stats where place_id = ${placeId} and industry = ${industry} and measure = 'median' and not is_demo`,
    sql<{ role: string; salary_min: number; salary_max: number; source: string; source_url: string | null; as_of: Date }[]>`
      select case when ${kk} then coalesce(s.role_kk, s.role_ru) else s.role_ru end as role,
             s.salary_min, s.salary_max, s.source, s.source_url, s.as_of
      from career_steps s join career_paths p on p.id = s.path_id
      where p.place_id = ${placeId} and p.industry = ${industry} and s.year = 1
        and s.salary_min is not null and s.salary_max is not null and not s.is_demo
      order by s.as_of desc limit 1`,
  ])
  const line = (item: CostItem): CostLine | null => {
    const r = costs.find((c) => c.item === item)
    return r
      ? { min: r.amount_min, max: r.amount_max, basis: r.basis, isDemo: r.is_demo, source: { name: r.source, url: r.source_url, asOf: day(r.as_of) } }
      : null
  }
  const w = wages[0]
  const s = starts[0]
  return {
    placeId,
    costs: Object.fromEntries(COST_ITEMS.map((i) => [i, line(i)])) as PlaceCalcData['costs'],
    median: w ? { amount: w.amount, period: w.period, geo: w.geo_level, source: { name: w.source, url: w.source_url, asOf: day(w.as_of) } } : null,
    start: s ? { min: s.salary_min, max: s.salary_max, role: s.role, source: { name: s.source, url: s.source_url, asOf: day(s.as_of) } } : null,
  }
}

export async function listWages(placeId: string): Promise<WageStat[]> {
  const rows = await db()<WageRow[]>`
    select industry, measure, amount, period, source, source_url, as_of, geo_level
    from wage_stats where place_id = ${placeId} and not is_demo order by amount desc`
  return rows.map((r) => ({ industry: r.industry, measure: r.measure, amount: r.amount, period: r.period, geo: r.geo_level, source: { name: r.source, url: r.source_url, asOf: day(r.as_of) } }))
}

/** Paths entered by the team after talking to employers. Test rows are included and marked. */
export async function listCareerPaths(placeId: string, locale: 'kk' | 'ru', opts: { demoOnly?: boolean; includeDemo?: boolean } = {}): Promise<CareerPath[]> {
  const kk = locale === 'kk'
  const rows = await db()<(Omit<CareerPath, 'steps'> & { steps: (Omit<CareerStep, 'source'> & { source: string; source_url: string | null; as_of: string })[] | null })[]>`
    select p.id, case when ${kk} then coalesce(p.title_kk, p.title_ru) else p.title_ru end as title, p.industry, p.tags, p.is_demo as "isDemo",
           (select json_agg(json_build_object('year', s.year,
                    'role', case when ${kk} then coalesce(s.role_kk, s.role_ru) else s.role_ru end,
                    'salaryMin', s.salary_min, 'salaryMax', s.salary_max, 'source', s.source, 'source_url', s.source_url,
                    'as_of', to_char(s.as_of, 'YYYY-MM-DD'), 'isDemo', s.is_demo) order by s.year)
            from career_steps s where s.path_id = p.id) as steps
    from career_paths p
    where p.place_id = ${placeId}
      and case when ${!!opts.demoOnly} then p.is_demo else (${!!opts.includeDemo} or not p.is_demo) end
    order by p.is_demo, p.created_at`
  return rows.map((p) => ({
    ...p,
    steps: (p.steps ?? []).map(({ source, source_url, as_of, ...s }) => ({ ...s, source: { name: source, url: source_url, asOf: as_of } })),
  }))
}

type Staff = { role: StaffRole }

export async function createCareerPath(actor: Staff, input: CareerPathInput): Promise<{ id: string }> {
  const isDemo = actor.role === 'demo'
  return db().begin(async (tx) => {
    const [path] = await tx<{ id: string }[]>`
      insert into career_paths (place_id, title_ru, title_kk, tags, industry, source_note, is_demo)
      values ('temirtau', ${input.titleRu}, ${input.titleKk ?? null}, ${input.tags}, ${input.industry}, ${input.sourceNote ?? null}, ${isDemo})
      returning id`
    for (const s of input.steps) {
      await tx`
        insert into career_steps (path_id, year, role_ru, role_kk, salary_min, salary_max, source, source_url, as_of, geo_level, is_demo)
        values (${path!.id}, ${s.year}, ${s.roleRu}, ${s.roleKk ?? null}, ${s.salaryMin ?? null}, ${s.salaryMax ?? null},
                ${s.source}, ${s.sourceUrl ?? null}, ${s.asOf}, 'city', ${isDemo})`
    }
    await tx`insert into audit_log (actor, action, target) values (${actor.role}, 'career_path.create', ${path!.id})`
    return path!
  })
}

export async function deleteCareerPath(actor: Staff, id: string): Promise<void> {
  const [row] = await db()<{ is_demo: boolean }[]>`select is_demo from career_paths where id = ${id}`
  if (!row) throw new HttpError(404, 'not_found')
  assertCanTouch(actor, row)
  await db()`delete from career_paths where id = ${id}`
  await db()`insert into audit_log (actor, action, target) values (${actor.role}, 'career_path.delete', ${id})`
}
