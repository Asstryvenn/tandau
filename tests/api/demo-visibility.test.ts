import { beforeEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { POST as createSession } from '@/app/api/sessions/route'
import { GET as listOpportunities } from '@/app/api/opportunities/route'
import { POST as book } from '@/app/api/bookings/route'
import { orgToken, staffToken } from '@/server/auth'
import { db } from '@/server/db'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

const B = 'http://localhost/api'
let ip = 0
function req(url: string, init: { method?: string; body?: unknown; cookie?: string } = {}) {
  const headers = new Headers({ 'content-type': 'application/json', 'x-forwarded-for': `198.51.100.${++ip % 250}` })
  if (init.cookie) headers.set('cookie', init.cookie)
  return new NextRequest(url, { method: init.method ?? 'POST', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
}
const jury = () => `tandau_staff=${staffToken('demo')}`
const ahead = () => new Date(Date.now() + 3 * 24 * 3600 * 1000)

/** Starts onboarding; with the jury's cookie on the same phone. Returns the session cookie and its test flag. */
async function student(cookie?: string): Promise<{ cookie: string; isDemo: boolean }> {
  const res = await createSession(req(`${B}/sessions`, { body: { lang: 'ru', gradeBand: '10', interests: ['it'], baselineContacts: 0 }, cookie }))
  expect(res.status).toBe(201)
  const sid = res.headers.get('set-cookie')!.match(/tandau_sid=[^;]+/)![0]
  return { cookie: cookie ? `${sid}; ${cookie}` : sid, isDemo: (await res.json()).session.isDemo }
}

async function listed(cookie?: string): Promise<string[]> {
  const res = await listOpportunities(req(`${B}/opportunities?lang=ru`, { method: 'GET', cookie }))
  return ((await res.json()).opportunities as { id: string }[]).map((o) => o.id)
}

const bookIt = (opportunityId: string, cookie: string) =>
  book(req(`${B}/bookings`, { body: { opportunityId, idempotencyKey: randomUUID() }, cookie }))

/**
 * The public demo password must not reach real students: what the jury creates is a test row,
 * a real student does not see or book it, and the jury's test student does not book real ones.
 */
describe('test invitations and the public demo password', () => {
  let realOrg: string
  let demoOrg: string
  let real: string
  let demo: string

  beforeEach(async () => {
    await resetDb()
    realOrg = await makeOrg({ name: 'Настоящая' })
    demoOrg = await makeOrg({ name: 'Тестовая', isDemo: true })
    real = await makeOpportunity({ orgId: realOrg, startsAt: ahead() })
    demo = await makeOpportunity({ orgId: demoOrg, startsAt: ahead(), isDemo: true })
  })

  it('onboarding on a phone with the jury signed in makes a test session; without it a real one', async () => {
    expect((await student()).isDemo).toBe(false)
    expect((await student(jury())).isDemo).toBe(true)
    const rows = await db()<{ is_demo: boolean }[]>`select is_demo from student_sessions order by created_at`
    expect(rows.map((r) => r.is_demo)).toEqual([false, true])
  })

  it('the list of invitations: a real student gets only real ones; the jury, a test session and a test cabinet get both', async () => {
    expect(await listed()).toEqual([real])
    expect(await listed((await student()).cookie)).toEqual([real])
    expect(await listed(jury())).toEqual([real, demo])
    const testStudent = await student(jury())
    expect(await listed(testStudent.cookie.split('; ')[0])).toEqual([real, demo]) // the session alone, jury cookie gone
    expect(await listed(`tandau_org=${orgToken(demoOrg)}`)).toEqual([real, demo])
    expect(await listed(`tandau_org=${orgToken(realOrg)}`)).toEqual([real])
  })

  it('a real student cannot book a test invitation: it does not exist for them (404), nothing is written', async () => {
    const { cookie } = await student()
    const res = await bookIt(demo, cookie)
    expect(res.status).toBe(404)
    expect((await res.json()).error.code).toBe('not_found')
    expect((await bookIt(real, cookie)).status).toBe(201)
    expect((await db()`select count(*)::int as n from bookings where opportunity_id = ${demo}`)[0]!.n).toBe(0)
  })

  it('the jury\'s test student books test invitations, not real ones (a real employer gets no request from the jury)', async () => {
    const { cookie } = await student(jury())
    expect((await bookIt(demo, cookie)).status).toBe(201)
    const res = await bookIt(real, cookie)
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: { code: 'demo_mismatch', messageKey: 'errors.demo_mismatch' } })
    expect((await db()`select count(*)::int as n from bookings where opportunity_id = ${real}`)[0]!.n).toBe(0)
  })

  it('a real session made before the jury signed in sees test invitations but gets a clear 409 when booking one', async () => {
    const { cookie } = await student()
    const res = await bookIt(demo, `${cookie}; ${jury()}`)
    expect(res.status).toBe(409)
    expect((await res.json()).error.code).toBe('demo_mismatch')
  })
})
