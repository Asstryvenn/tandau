import { beforeEach, describe, expect, it } from 'vitest'
import { countOpenOpportunities } from '@/server/repos/opportunities'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

const tomorrow = () => new Date(Date.now() + 24 * 3600 * 1000)
const yesterday = () => new Date(Date.now() - 24 * 3600 * 1000)

describe('countOpenOpportunities', () => {
  beforeEach(resetDb)

  it('counts published future or undated opportunities of verified orgs', async () => {
    const org = await makeOrg()
    await makeOpportunity({ orgId: org, startsAt: tomorrow() })
    await makeOpportunity({ orgId: org, startsAt: null })
    expect(await countOpenOpportunities('temirtau')).toBe(2)
  })

  it('skips past, draft and closed opportunities', async () => {
    const org = await makeOrg()
    await makeOpportunity({ orgId: org, startsAt: yesterday() })
    await makeOpportunity({ orgId: org, status: 'draft' })
    await makeOpportunity({ orgId: org, status: 'closed' })
    expect(await countOpenOpportunities('temirtau')).toBe(0)
  })

  it('skips orgs that are pending or blocked', async () => {
    await makeOpportunity({ orgId: await makeOrg({ status: 'pending' }) })
    await makeOpportunity({ orgId: await makeOrg({ status: 'blocked' }) })
    expect(await countOpenOpportunities('temirtau')).toBe(0)
  })

  it('does not count test (demo) data: the headline says "verified by the team"', async () => {
    const demoOrg = await makeOrg({ isDemo: true })
    await makeOpportunity({ orgId: demoOrg, isDemo: true })
    expect(await countOpenOpportunities('temirtau')).toBe(0)
  })

  it('only counts the requested place', async () => {
    const org = await makeOrg()
    await makeOpportunity({ orgId: org })
    expect(await countOpenOpportunities('astana')).toBe(0)
  })
})
