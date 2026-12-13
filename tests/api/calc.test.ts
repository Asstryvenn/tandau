import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { GET as calc } from '@/app/api/calc/route'
import { POST as login } from '@/app/api/admin/login/route'
import { POST as addPath } from '@/app/api/admin/career-paths/route'
import { DELETE as delPath } from '@/app/api/admin/career-paths/[id]/route'
import { hashPassword } from '@/server/auth'
import { db } from '@/server/db'
import { resetDb } from '../helpers/db'

const B = 'http://localhost/api'
let ip = 0
function req(url: string, init: { method?: string; body?: unknown; cookie?: string } = {}) {
  const headers = new Headers({ 'content-type': 'application/json', 'x-forwarded-for': `10.2.0.${++ip % 250}` })
  if (init.cookie) headers.set('cookie', init.cookie)
  return new NextRequest(url, { method: init.method ?? 'POST', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
}
async function loginAs(password: string): Promise<string> {
  const res = await login(req(`${B}/admin/login`, { body: { password } }))
  return res.headers.get('set-cookie')!.match(/tandau_staff=[^;]+/)![0]
}
const p = <T extends Record<string, string>>(v: T) => ({ params: Promise.resolve(v) })

const path = {
  titleRu: 'Оператор → мастер',
  industry: 'industry',
  tags: ['engineering'],
  steps: [{ year: 1, roleRu: 'Оператор', salaryMin: 250000, salaryMax: 300000, source: 'Звонок в организацию, 13.12.2026', asOf: '2026-12-13' }],
}

beforeAll(async () => {
  process.env.ADMIN_PASSWORD_HASH = await hashPassword('correct horse battery staple')
  process.env.DEMO_PASSWORD = 'demo-pass'
})
beforeEach(resetDb)

describe('GET /api/calc', () => {
  it('compares Temirtau with Astana from the seeded official figures', async () => {
    // resetDb empties cost_items: put back one row per item, as the migration seeds them
    await db()`insert into cost_items (place_id, item, amount_min, amount_max, source, as_of, geo_level) values
      ('temirtau', 'rent_1room', 153300, 204400, 'БНС', '2026-11-30', 'region'), ('temirtau', 'food', 35938, 45296, 'БНС', '2026-09-30', 'region'),
      ('temirtau', 'transport', 4400, 6000, 'СМИ', '2025-04-01', 'city'), ('astana', 'rent_1room', 188430, 251240, 'БНС', '2026-11-30', 'city'),
      ('astana', 'food', 38912, 49024, 'БНС', '2026-09-30', 'city'), ('astana', 'transport', 6600, 9000, 'СМИ', '2026-10-15', 'city')`
    const res = await calc(req(`${B}/calc?away=astana&industry=industry`, { method: 'GET' }))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.home.income).toEqual({ min: 521186, max: 521186 })
    expect(body.home.costs).toEqual({ min: 193638, max: 255696 })
    expect(body.home.leftover).toEqual({ min: 521186 - 255696, max: 521186 - 193638 })
    expect(body.away.placeId).toBe('astana')
    expect(body.away.income).toEqual({ min: 513019, max: 513019 })
  })

  it('an unknown city or a made-up parameter is a 400 with the common error shape', async () => {
    const res = await calc(req(`${B}/calc?away=paris`, { method: 'GET' }))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: { code: 'validation_failed', messageKey: 'errors.validation_failed' } })
    expect((await calc(req(`${B}/calc?name=x`, { method: 'GET' }))).status).toBe(400)
  })

  it('a starting salary from an employer enters the calculation; without costs the leftover is null', async () => {
    const admin = await loginAs('correct horse battery staple')
    expect((await addPath(req(`${B}/admin/career-paths`, { body: path, cookie: admin }))).status).toBe(201)
    const body = await (await calc(req(`${B}/calc?industry=industry`, { method: 'GET' }))).json()
    expect(body.home.start).toEqual({ min: 250000, max: 300000 })
    expect(body.home.costs).toBeNull()
    expect(body.home.leftover).toBeNull()
    expect(body.home.missing).toEqual(['rent_1room', 'food', 'transport'])
  })
})

describe('career paths in the admin', () => {
  it('needs a staff login; a bad step is refused; the demo role writes test rows and cannot delete real ones', async () => {
    expect((await addPath(req(`${B}/admin/career-paths`, { body: path }))).status).toBe(401)
    const admin = await loginAs('correct horse battery staple')
    const demo = await loginAs('demo-pass')
    const bad = { ...path, steps: [{ ...path.steps[0], salaryMin: 400000, salaryMax: 100000 }] }
    expect((await addPath(req(`${B}/admin/career-paths`, { body: bad, cookie: admin }))).status).toBe(400)
    const real = await (await addPath(req(`${B}/admin/career-paths`, { body: path, cookie: admin }))).json()
    const test = await (await addPath(req(`${B}/admin/career-paths`, { body: path, cookie: demo }))).json()
    const rows = await db()<{ id: string; is_demo: boolean }[]>`select id, is_demo from career_paths order by is_demo`
    expect(rows.map((r) => r.is_demo)).toEqual([false, true])
    expect((await delPath(req(`${B}/admin/career-paths/${real.id}`, { method: 'DELETE', cookie: demo }), p({ id: real.id }))).status).toBe(403)
    expect((await delPath(req(`${B}/admin/career-paths/${test.id}`, { method: 'DELETE', cookie: demo }), p({ id: test.id }))).status).toBe(204)
  })
})
