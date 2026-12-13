import { beforeEach, describe, expect, it } from 'vitest'
import { getOpenOpportunity, listOpenOpportunities } from '@/server/repos/opportunities'
import { listTeenOrgs } from '@/server/repos/teen-orgs'
import { loadPlaceSnapshot } from '@/server/repos/place-snapshot'
import { loadCalcData, listCareerPaths } from '@/server/repos/calc'
import { db } from '@/server/db'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

const soon = () => new Date(Date.now() + 86_400_000)

/** Decision 103: test records reach only a browser signed in as team or jury. */
describe('test data is hidden from students without the staff sign-in', () => {
  beforeEach(resetDb)

  it('an invitation made by a test organization is not listed, not found and not in the snapshot; staff see it', async () => {
    const realOrg = await makeOrg({ name: 'Настоящая' })
    const demoOrg = await makeOrg({ name: 'Демо', isDemo: true })
    const real = await makeOpportunity({ orgId: realOrg, startsAt: soon() })
    const demoOpp = await makeOpportunity({ orgId: demoOrg, startsAt: soon(), isDemo: true })
    // A real-looking invitation under a test organization is hidden too.
    const underDemoOrg = await makeOpportunity({ orgId: demoOrg, startsAt: soon() })

    expect((await listOpenOpportunities('temirtau', 'ru', false)).map((o) => o.id)).toEqual([real])
    expect(await getOpenOpportunity(demoOpp, 'ru', false)).toBeNull()
    expect(await getOpenOpportunity(underDemoOrg, 'ru', false)).toBeNull()
    expect((await listOpenOpportunities('temirtau', 'ru', true)).map((o) => o.id).sort()).toEqual([real, demoOpp, underDemoOrg].sort())
    expect(await getOpenOpportunity(demoOpp, 'ru', true)).not.toBeNull()

    const hidden = await loadPlaceSnapshot('temirtau', 'ru', false)
    expect(hidden.opportunities.map((o) => o.id)).toEqual([real])
    expect(hidden.orgs.map((o) => o.name)).toEqual(['Настоящая'])
    expect((await loadPlaceSnapshot('temirtau', 'ru', true)).orgs).toHaveLength(2)
  })

  it('the lesson and the map get only real organizations unless the viewer is staff', async () => {
    await makeOrg({ name: 'Настоящая' })
    await makeOrg({ name: 'Демо', isDemo: true })
    expect((await listTeenOrgs('temirtau', false)).map((o) => o.name)).toEqual(['Настоящая'])
    expect((await listTeenOrgs('temirtau', true)).map((o) => o.name).sort()).toEqual(['Демо', 'Настоящая'])
  })

  it('test cost rows and test career paths stay out of the calculator and the ladder for students', async () => {
    await db()`
      insert into cost_items (place_id, item, amount_min, amount_max, source, as_of, geo_level, is_demo)
      values ('temirtau', 'rent_1room', 1, 2, 'test', '2026-12-01', 'city', true)`
    await db()`insert into career_paths (place_id, title_ru, tags, is_demo) values ('temirtau', 'Тестовый путь', '{it}', true)`
    expect((await loadCalcData('temirtau', 'it', 'ru', false)).costs.rent_1room).toBeNull()
    expect((await loadCalcData('temirtau', 'it', 'ru', true)).costs.rent_1room).toMatchObject({ min: 1, isDemo: true })
    expect(await listCareerPaths('temirtau', 'ru')).toHaveLength(0)
    expect(await listCareerPaths('temirtau', 'ru', { includeDemo: true })).toHaveLength(1)
  })
})
