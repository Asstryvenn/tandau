import { describe, expect, it } from 'vitest'
import { db } from '@/server/db'

/**
 * Guard against storing personal data of minors by accident: adding any column
 * to student_sessions must be a conscious change to this list (and to docs/PLAN.md).
 */
const ALLOWED = [
  'baseline_contacts',
  'created_at',
  'expires_at',
  'grade_band',
  'id',
  'interests',
  'is_demo',
  'lang',
  'last_seen_at',
  'nickname',
  'place_id',
  'recovery_hash',
  'token_hash',
  'tracking_consent',
]

describe('student_sessions', () => {
  it('has exactly the allowed columns and nothing personal', async () => {
    const rows = await db()<{ column_name: string }[]>`
      select column_name from information_schema.columns
      where table_schema = 'public' and table_name = 'student_sessions'
      order by column_name`
    expect(rows.map((r) => r.column_name)).toEqual(ALLOWED)
  })
})
