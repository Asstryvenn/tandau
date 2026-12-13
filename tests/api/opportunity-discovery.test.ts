import { beforeEach, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { GET as lesson } from '@/app/api/lesson/route'
import { db } from '@/server/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'
import { resetDb } from '../helpers/db'

beforeEach(resetDb)

it('lists only open lesson invitations from verified real hosts that accept teens', async () => {
  const date = new Date(Date.now() + 86_400_000)
  const real = await makeOrg()
  await db()`update orgs set accepts_teens = true where id = ${real}`
  const id = await makeOpportunity({ orgId: real, startsAt: date, titleKk: 'Топтық сынама' })
  await makeOpportunity({ orgId: real, startsAt: date, isDemo: true })
  await makeOpportunity({ orgId: real, startsAt: date, status: 'closed' })
  await makeOpportunity({ orgId: real })
  await makeOpportunity({ orgId: await makeOrg({ status: 'pending' }), startsAt: date })
  const response = await lesson(new NextRequest('http://localhost/api/lesson?lang=kk'))
  expect(response.status).toBe(200)
  expect((await response.json()).invitations).toEqual([expect.objectContaining({ id, title: 'Топтық сынама' })])
  expect((await lesson(new NextRequest('http://localhost/api/lesson?lang=en'))).status).toBe(400)
})
