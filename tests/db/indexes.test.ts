import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/server/db'

const ID = '00000000-0000-0000-0000-000000000001'

/**
 * The queries the app runs most (or on every delete cascade), and the index each must be able to use.
 * Tables are tiny in tests, so sequential scans are switched off: the plan then shows whether a
 * usable index exists at all ("Seq Scan" with seqscan off means there is none).
 */
const QUERIES: [name: string, sql: string, index: RegExp][] = [
  // Seats left on every invitation card, the cabinet, the map, the lesson and book_opportunity().
  ['seats taken', `select count(*) from bookings b where b.opportunity_id = '${ID}' and b.status in ('requested', 'time_proposed', 'confirmed')`, /bookings_opportunity_status_idx|bookings_one_active_per_student/],
  // Deleting an invitation (reset_demo) cascades to all its bookings, whatever their status.
  ['bookings of an invitation', `select id from bookings where opportunity_id = '${ID}'`, /bookings_opportunity_status_idx/],
  // Employer cabinet: invitations and bookings of one organization.
  ['invitations of an organization', `select id from opportunities where org_id = '${ID}'`, /opportunities_org_idx/],
  // Telegram: /stop and replies look the organization up by chat.
  ['organization by Telegram chat', `select telegram_lang from orgs where telegram_chat_id = 555`, /orgs_telegram_chat_idx/],
  // "Delete my data" and the nightly purge: complaints keep no link to a deleted session.
  ['complaints of a session', `select id from complaints where session_id = '${ID}'`, /complaints_session_idx/],
  // Already indexed before this change; kept here so nobody drops them by accident.
  ['bookings of a student', `select id from bookings where session_id = '${ID}'`, /bookings_session_idx/],
  ['parent card by link', `select id from bookings where parent_token_hash = 'x'`, /bookings_parent_token_hash_key/],
  ['session by cookie', `select id from student_sessions where token_hash = 'x'`, /student_sessions_token_hash_key/],
  ['open invitations of a place', `select id from opportunities where place_id = 'temirtau' and status = 'published'`, /opportunities_place_idx/],
]

describe('indexes for the queries the app runs', () => {
  beforeAll(async () => {
    await db()`set enable_seqscan = off`
  })
  afterAll(async () => {
    await db()`reset enable_seqscan`
  })

  for (const [name, query, index] of QUERIES) {
    it(name, async () => {
      const plan = (await db().unsafe(`explain ${query}`)).map((r) => (r as Record<string, string>)['QUERY PLAN']).join('\n')
      expect(plan).toMatch(index)
      expect(plan).not.toContain('Seq Scan')
    })
  }
})
