import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/server/db'
import { loadPlaceSnapshot } from '@/server/repos/place-snapshot'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

describe('loadPlaceSnapshot', () => {
  beforeEach(resetDb)

  it('reads invitations with host status, seats taken, the Kazakh title and the city average salary', async () => {
    const org = await makeOrg({ name: 'Аптека' })
    const blocked = await makeOrg({ status: 'blocked', name: 'Заблокированная' })
    const opp = await makeOpportunity({ orgId: org, capacity: 2, tags: ['medicine'], titleKk: 'Дәріханадағы күн' })
    await makeOpportunity({ orgId: blocked })
    await makeOpportunity({ orgId: org, status: 'draft' })
    const [s] = await db()<{ id: string }[]>`
      insert into student_sessions (token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts)
      values ('t', 'r', 'temirtau', 'kk', '10', '{medicine}', 0) returning id`
    await db()`insert into bookings (opportunity_id, session_id, idempotency_key, status) values (${opp}, ${s!.id}, gen_random_uuid(), 'requested')`

    const snap = await loadPlaceSnapshot('temirtau', 'kk', { showDemo: false })
    const mine = snap.opportunities.find((o) => o.id === opp)!
    expect(mine).toMatchObject({ title: 'Дәріханадағы күн', hostName: 'Аптека', taken: 1, capacity: 2, hostStatus: 'verified', tags: ['medicine'] })
    expect(snap.opportunities.map((o) => o.hostStatus).sort()).toEqual(['blocked', 'verified'])
    expect(snap.orgs.map((g) => g.name)).toEqual(['Аптека'])
    expect(snap.avgSalary).toMatchObject({ value: 371118, period: 'III кв. 2024' })
  })
})
