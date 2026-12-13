import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/server/db'
import { getOpenOpportunity, listOpenOpportunities } from '@/server/repos/opportunities'
import { listTeenOrgs } from '@/server/repos/teen-orgs'
import { loadPlaceSnapshot } from '@/server/repos/place-snapshot'
import { listCareerPaths } from '@/server/repos/calc'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

async function careerPath(title: string, isDemo: boolean) {
  const [p] = await db()<{ id: string }[]>`
    insert into career_paths (place_id, title_ru, tags, is_demo) values ('temirtau', ${title}, '{it}', ${isDemo}) returning id`
  await db()`
    insert into career_steps (path_id, year, role_ru, source, as_of, geo_level, is_demo)
    values (${p!.id}, 1, ${title + ': стажёр'}, 'test', '2026-12-01', 'city', ${isDemo})`
}

async function mentor(name: string, isDemo: boolean) {
  await db()`
    insert into mentors (place_id, first_name, profession_ru, path, tags, consent_at, moderation, source, is_demo)
    values ('temirtau', ${name}, 'инженер', 'stayed', '{it}', now(), 'verified', 'test', ${isDemo})`
}

/**
 * Anything written under the public demo password is a test row. A real student must not see
 * it anywhere (it could carry any text and contact); the team, the jury and test sessions do.
 */
describe('test rows are shown only to those who may see them', () => {
  let realOpp: string
  let demoOpp: string

  beforeEach(async () => {
    await resetDb()
    const real = await makeOrg({ name: 'Настоящая аптека' })
    const demo = await makeOrg({ name: 'Тестовая студия', isDemo: true })
    await db()`update orgs set accepts_teens = true`
    const ahead = new Date(Date.now() + 86_400_000)
    realOpp = await makeOpportunity({ orgId: real, startsAt: ahead, tags: ['it'] })
    demoOpp = await makeOpportunity({ orgId: demo, startsAt: ahead, tags: ['it'], isDemo: true })
    await careerPath('Настоящий путь', false)
    await careerPath('Тестовый путь', true)
    await mentor('Айгерим', false)
    await mentor('Тест', true)
  })

  it('a real student sees only real organizations, invitations, mentors and paths', async () => {
    const view = { showDemo: false }
    expect((await listOpenOpportunities('temirtau', 'ru', view)).map((o) => o.id)).toEqual([realOpp])
    expect(await getOpenOpportunity(demoOpp, 'ru', view)).toBeNull()
    expect(await getOpenOpportunity(realOpp, 'ru', view)).not.toBeNull()
    expect((await listTeenOrgs('temirtau', view)).map((g) => g.name)).toEqual(['Настоящая аптека'])
    const snap = await loadPlaceSnapshot('temirtau', 'ru', view)
    expect(snap.opportunities.map((o) => o.id)).toEqual([realOpp])
    expect(snap.orgs.map((g) => g.name)).toEqual(['Настоящая аптека'])
    expect(snap.mentors.map((m) => m.name)).toEqual(['Айгерим'])
    expect(snap.careerSteps.map((s) => s.role)).toEqual(['Настоящий путь: стажёр'])
    expect((await listCareerPaths('temirtau', 'ru', view)).map((p) => p.title)).toEqual(['Настоящий путь'])
  })

  it('the team, the jury and test sessions see both, test ones marked', async () => {
    const view = { showDemo: true }
    const list = await listOpenOpportunities('temirtau', 'ru', view)
    expect(list.map((o) => [o.id, o.isDemo])).toEqual([
      [realOpp, false],
      [demoOpp, true],
    ])
    expect((await getOpenOpportunity(demoOpp, 'ru', view))?.isDemo).toBe(true)
    expect(await listTeenOrgs('temirtau', view)).toHaveLength(2)
    const snap = await loadPlaceSnapshot('temirtau', 'ru', view)
    expect(snap.opportunities).toHaveLength(2)
    expect(snap.orgs).toHaveLength(2)
    expect(snap.mentors).toHaveLength(2)
    expect(snap.careerSteps).toHaveLength(2)
    expect(await listCareerPaths('temirtau', 'ru', view)).toHaveLength(2)
  })
})
