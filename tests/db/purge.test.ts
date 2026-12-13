import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/server/db'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

async function sessionRow(expiresAt: string) {
  const [s] = await db()<{ id: string }[]>`
    insert into student_sessions (token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts, expires_at)
    values (${crypto.randomUUID()}, ${crypto.randomUUID()}, 'temirtau', 'ru', '10', '{it}', 0, now() + ${expiresAt}::interval)
    returning id`
  return s!.id
}

describe('purge_expired()', () => {
  beforeEach(resetDb)

  it('deletes sessions past 180 days with their bookings; live sessions stay', async () => {
    const old = await sessionRow('-1 day')
    const live = await sessionRow('30 days')
    const opp = await makeOpportunity({ orgId: await makeOrg() })
    for (const s of [old, live])
      await db()`insert into bookings (opportunity_id, session_id, idempotency_key) values (${opp}, ${s}, ${crypto.randomUUID()})`
    const [{ result }] = await db()`select purge_expired() as result`
    expect(result.student_sessions).toBe(1)
    const left = await db()`select session_id from bookings`
    expect(left.map((r) => r.session_id)).toEqual([live])
  })

  it('nobody but the server can run it', async () => {
    const [row] = await db()`select has_function_privilege('anon', 'purge_expired()', 'execute') as can`
    expect(row!.can).toBe(false)
  })
})
