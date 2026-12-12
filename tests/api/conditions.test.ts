import { beforeEach, describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { POST as create } from '@/app/api/sessions/route'
import { GET, PUT } from '@/app/api/conditions/route'
import { resetDb } from '../helpers/db'

const B = 'http://localhost/api'
let ip = 0
function req(url: string, init: { method?: string; body?: unknown; cookie?: string } = {}) {
  const headers = new Headers({ 'content-type': 'application/json', 'x-forwarded-for': `198.51.100.${++ip % 250}` })
  if (init.cookie) headers.set('cookie', init.cookie)
  return new NextRequest(url, { method: init.method ?? 'POST', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
}
async function student(): Promise<string> {
  const res = await create(req(`${B}/sessions`, { body: { lang: 'ru', gradeBand: '10', interests: ['it'], baselineContacts: 0 } }))
  return res.headers.get('set-cookie')!.match(/tandau_sid=[^;]+/)![0]
}
const put = (cookie: string | undefined, body: unknown) => PUT(req(`${B}/conditions`, { method: 'PUT', body, cookie }))

describe('/api/conditions', () => {
  beforeEach(resetDb)

  it('without a session: 401', async () => {
    expect((await put(undefined, { conditions: [{ id: 'field', importance: 3 }] })).status).toBe(401)
  })

  it('saves, returns in catalog order, and replaces on the next save', async () => {
    const cookie = await student()
    const res = await put(cookie, { conditions: [{ id: 'community', importance: 1 }, { id: 'salary_from', importance: 3, param: 300000 }] })
    expect(res.status).toBe(200)
    expect((await res.json()).conditions).toEqual([{ id: 'salary_from', importance: 3, param: 300000 }, { id: 'community', importance: 1 }])
    await put(cookie, { conditions: [{ id: 'field', importance: 2 }] })
    expect((await (await GET(req(`${B}/conditions`, { method: 'GET', cookie }))).json()).conditions).toEqual([{ id: 'field', importance: 2 }])
  })

  it('rejects unknown ids, duplicates, a parameter on the wrong condition and odd salaries', async () => {
    const cookie = await student()
    for (const conditions of [
      [{ id: 'free_money', importance: 3 }],
      [{ id: 'field', importance: 3 }, { id: 'field', importance: 1 }],
      [{ id: 'field', importance: 3, param: 300000 }],
      [{ id: 'salary_from', importance: 3, param: 123 }],
      [{ id: 'field', importance: 5 }],
      [],
    ]) {
      expect((await put(cookie, { conditions })).status, JSON.stringify(conditions)).toBe(400)
    }
  })
})
