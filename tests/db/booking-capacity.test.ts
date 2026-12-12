import { beforeEach, describe, expect, it } from 'vitest'
import { randomUUID } from 'node:crypto'
import { db } from '@/server/db'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

async function session() {
  const [s] = await db()<{ id: string }[]>`
    insert into student_sessions (token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts)
    values (${randomUUID()}, ${randomUUID()}, 'temirtau', 'ru', '10', '{it}', 0) returning id`
  return s!.id
}

describe('book_opportunity', () => {
  beforeEach(resetDb)

  // Locally PGlite has one connection, so the two calls run one after another; on Supabase the
  // `select … for update` in book_opportunity() is what serializes them. Checked live too (docs/QA.md).
  it('capacity 1, two bookings at once: one wins, the other gets capacity_full', async () => {
    const opp = await makeOpportunity({ orgId: await makeOrg(), startsAt: new Date(Date.now() + 86_400_000), capacity: 1 })
    const [a, b] = [await session(), await session()]
    const call = (s: string) =>
      db()<{ booking_id: string | null; error: string | null }[]>`
        select * from book_opportunity(${opp}, ${s}, ${randomUUID()}, null, ${randomUUID()}, now() + interval '1 day')`
    const results = (await Promise.all([call(a), call(b)])).map((r) => r[0]!.error ?? 'ok').sort()
    expect(results).toEqual(['capacity_full', 'ok'])
    expect((await db()`select count(*)::int as n from bookings`)[0]!.n).toBe(1)
  })

  it('anon cannot execute it', async () => {
    const [row] = await db()<{ ok: boolean }[]>`
      select has_function_privilege('anon', 'book_opportunity(uuid, uuid, uuid, text, text, timestamptz)', 'execute') as ok`
    expect(row!.ok).toBe(false)
  })
})
