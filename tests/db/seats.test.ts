import { beforeEach, describe, expect, it } from 'vitest'
import { randomUUID } from 'node:crypto'
import { db } from '@/server/db'
import { BOOKING_STATUSES } from '@/lib/booking/state'
import { getOpenOpportunity, listOpenOpportunities, countOpenOpportunities } from '@/server/repos/opportunities'
import { listOrgOpportunities } from '@/server/repos/org'
import { listTeenOrgs } from '@/server/repos/teen-orgs'
import { loadPlaceSnapshot } from '@/server/repos/place-snapshot'
import { loadPlaceMetrics } from '@/server/repos/metrics'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

/** A real student is looking (no test rows). */
const REAL = { showDemo: false }

async function bookingWith(opp: string, status: string) {
  const [s] = await db()<{ id: string }[]>`
    insert into student_sessions (token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts)
    values (${randomUUID()}, ${randomUUID()}, 'temirtau', 'ru', '10', '{it}', 0) returning id`
  await db()`insert into bookings (opportunity_id, session_id, idempotency_key, status) values (${opp}, ${s!.id}, ${randomUUID()}, ${status}::booking_status)`
}

/** Every screen that shows seats, and the booking function itself, must agree on what holds a seat. */
describe('seats are counted the same everywhere', () => {
  beforeEach(resetDb)

  it('one booking in every status, capacity 4: three hold a seat, one seat is left on every screen and in book_opportunity', async () => {
    const org = await makeOrg()
    const opp = await makeOpportunity({ orgId: org, capacity: 4, startsAt: new Date(Date.now() + 86_400_000) })
    for (const status of BOOKING_STATUSES) await bookingWith(opp, status)

    expect((await getOpenOpportunity(opp, 'ru', REAL))!.seatsLeft).toBe(1)
    expect((await listOpenOpportunities('temirtau', 'ru', REAL))[0]!.seatsLeft).toBe(1)
    expect((await listOrgOpportunities(org, 'ru'))[0]!.taken).toBe(3)
    expect((await listTeenOrgs('temirtau', REAL))[0]!.openSlots).toBe(1)
    expect((await loadPlaceSnapshot('temirtau', 'ru', REAL)).opportunities[0]!.taken).toBe(3)

    const book = async () => {
      const [s] = await db()<{ id: string }[]>`
        insert into student_sessions (token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts)
        values (${randomUUID()}, ${randomUUID()}, 'temirtau', 'ru', '10', '{it}', 0) returning id`
      const [r] = await db()<{ error: string | null }[]>`
        select error from book_opportunity(${opp}, ${s!.id}, ${randomUUID()}, null, ${randomUUID()}, now() + interval '1 day')`
      return r!.error ?? 'ok'
    }
    expect(await book()).toBe('ok')
    expect(await book()).toBe('capacity_full')
    expect((await getOpenOpportunity(opp, 'ru', REAL))!.seatsLeft).toBe(0)
  })

  it('"open" means the same in the counter, the list and the report: published, ahead, verified host', async () => {
    const verified = await makeOrg()
    const pending = await makeOrg({ status: 'pending' })
    const ahead = new Date(Date.now() + 86_400_000)
    const open = await makeOpportunity({ orgId: verified, startsAt: ahead })
    await makeOpportunity({ orgId: verified, startsAt: null }) // by arrangement: open
    await makeOpportunity({ orgId: verified, startsAt: new Date(Date.now() - 60_000) }) // past
    await makeOpportunity({ orgId: verified, startsAt: ahead, status: 'closed' })
    await makeOpportunity({ orgId: pending, startsAt: ahead })

    expect(await countOpenOpportunities('temirtau')).toBe(2)
    expect((await listOpenOpportunities('temirtau', 'ru', REAL)).map((o) => o.id)).toContain(open)
    expect(await listOpenOpportunities('temirtau', 'ru', REAL)).toHaveLength(2)
    expect((await loadPlaceMetrics('temirtau')).real.openOpportunities).toBe(2)
  })
})
