import { beforeEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { POST as create } from '@/app/api/sessions/route'
import { GET as me, DELETE as forget } from '@/app/api/sessions/me/route'
import { POST as restore } from '@/app/api/sessions/restore/route'
import { db } from '@/server/db'
import { resetDb } from '../helpers/db'

const BASE = 'http://localhost/api/sessions'
const valid = { lang: 'kk', gradeBand: '10', interests: ['it', 'engineering'], baselineContacts: 0 }

function req(url: string, init: { method?: string; body?: unknown; ip?: string; cookie?: string } = {}) {
  const headers = new Headers({ 'content-type': 'application/json', 'x-forwarded-for': init.ip ?? '203.0.113.7' })
  if (init.cookie) headers.set('cookie', init.cookie)
  return new NextRequest(url, {
    method: init.method ?? 'POST',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
}

function sidFrom(res: Response): string {
  const header = res.headers.get('set-cookie') ?? ''
  const match = header.match(/tandau_sid=([^;]+)/)
  if (!match) throw new Error(`no session cookie in: ${header}`)
  return `tandau_sid=${match[1]}`
}

describe('POST /api/sessions', () => {
  beforeEach(resetDb)

  it('creates an anonymous session, sets a safe cookie and returns a recovery code', async () => {
    const res = await create(req(BASE, { body: valid }))
    expect(res.status).toBe(201)
    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/tandau_sid=[A-Za-z0-9_-]{40,}/)
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/Secure/i)
    expect(cookie).toMatch(/SameSite=lax/i)
    const body = await res.json()
    expect(body.recoveryCode).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/)
    expect(body.session).toMatchObject({ lang: 'kk', gradeBand: '10', interests: ['it', 'engineering'], baselineContacts: 0 })
  })

  it('stores only hashes, never the token or the recovery code', async () => {
    const res = await create(req(BASE, { body: valid }))
    const { recoveryCode } = await res.json()
    const token = sidFrom(res).split('=')[1]!
    const [row] = await db()<{ token_hash: string; recovery_hash: string }[]>`select token_hash, recovery_hash from student_sessions`
    expect(row!.token_hash).not.toContain(token)
    expect(row!.recovery_hash).not.toContain(recoveryCode.replace('-', ''))
    expect(row!.token_hash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('rejects a nickname with a phone number in it, like the booking form does (decision 44)', async () => {
    for (const nickname of ['87011234567', 'Арман 8701 123', '+7 701 12 34']) {
      const res = await create(req(BASE, { body: { ...valid, nickname } }))
      expect(res.status, nickname).toBe(400)
    }
    expect((await db()`select count(*)::int as n from student_sessions`)[0]!.n).toBe(0)
    expect((await create(req(BASE, { body: { ...valid, nickname: 'Арман 11Б' } }))).status).toBe(201)
  })

  it('rejects an interest tag that is not in the catalog', async () => {
    const res = await create(req(BASE, { body: { ...valid, interests: ['it', 'hacking'] } }))
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('validation_failed')
  })

  it('rejects grade 8, zero or six interests, and an unknown baseline answer', async () => {
    for (const bad of [
      { ...valid, gradeBand: '8' },
      { ...valid, interests: [] },
      { ...valid, interests: ['it', 'engineering', 'medicine', 'education', 'creative', 'business'] },
      { ...valid, baselineContacts: 4 },
    ]) {
      expect((await create(req(BASE, { body: bad }))).status).toBe(400)
    }
  })

  it('ignores fields it does not know (no way to smuggle personal data in)', async () => {
    const res = await create(req(BASE, { body: { ...valid, phone: '+77010000000', school: '№ 7' } }))
    expect(res.status).toBe(201)
    expect(JSON.stringify(await res.json())).not.toMatch(/7701|№ 7/)
  })

  it('limits session creation to 60 per hour from one network (a whole class can still start)', async () => {
    for (let i = 0; i < 60; i++) expect((await create(req(BASE, { body: valid, ip: '198.51.100.1' }))).status).toBe(201)
    const res = await create(req(BASE, { body: valid, ip: '198.51.100.1' }))
    expect(res.status).toBe(429)
    expect((await create(req(BASE, { body: valid, ip: '198.51.100.2' }))).status).toBe(201)
  })
})

describe('GET and DELETE /api/sessions/me', () => {
  beforeEach(resetDb)

  it('returns 401 without a cookie', async () => {
    const res = await me(req(`${BASE}/me`, { method: 'GET' }))
    expect(res.status).toBe(401)
  })

  it('returns the session for its cookie', async () => {
    const cookie = sidFrom(await create(req(BASE, { body: valid })))
    const res = await me(req(`${BASE}/me`, { method: 'GET', cookie }))
    expect(res.status).toBe(200)
    expect((await res.json()).session.gradeBand).toBe('10')
  })

  it('deletes the session and clears the cookie', async () => {
    const cookie = sidFrom(await create(req(BASE, { body: valid })))
    const res = await forget(req(`${BASE}/me`, { method: 'DELETE', cookie }))
    expect(res.status).toBe(204)
    expect(res.headers.get('set-cookie')).toMatch(/tandau_sid=;.*Max-Age=0/i)
    const [{ n }] = await db()<{ n: number }[]>`select count(*)::int as n from student_sessions`
    expect(n).toBe(0)
  })
})

describe('POST /api/sessions/restore', () => {
  beforeEach(resetDb)

  it('restores with the right code (any case, with or without dash) and rotates the cookie', async () => {
    const first = await create(req(BASE, { body: valid }))
    const oldCookie = sidFrom(first)
    const { recoveryCode } = await first.json()
    const typed = recoveryCode.toLowerCase().replace('-', ' ')
    const res = await restore(req(`${BASE}/restore`, { body: { code: typed } }))
    expect(res.status).toBe(200)
    const newCookie = sidFrom(res)
    expect(newCookie).not.toBe(oldCookie)
    expect((await me(req(`${BASE}/me`, { method: 'GET', cookie: newCookie }))).status).toBe(200)
    expect((await me(req(`${BASE}/me`, { method: 'GET', cookie: oldCookie }))).status).toBe(401)
  })

  it('returns 404 for a wrong code', async () => {
    await create(req(BASE, { body: valid }))
    const res = await restore(req(`${BASE}/restore`, { body: { code: 'ABCD-EFGH' } }))
    expect(res.status).toBe(404)
  })

  it('limits guessing to 10 tries per 15 minutes from one network', async () => {
    for (let i = 0; i < 10; i++) await restore(req(`${BASE}/restore`, { body: { code: 'ABCD-EFGH' }, ip: '192.0.2.9' }))
    const res = await restore(req(`${BASE}/restore`, { body: { code: 'ABCD-EFGH' }, ip: '192.0.2.9' }))
    expect(res.status).toBe(429)
  })
})
