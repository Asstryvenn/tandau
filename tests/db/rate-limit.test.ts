import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/server/db'
import { rateLimit } from '@/server/rate-limit'
import { resetDb } from '../helpers/db'

describe('rateLimit (SQL hit_rate_limit)', () => {
  beforeEach(resetDb)

  it('allows up to the limit inside one window, then refuses', async () => {
    const results: boolean[] = []
    for (let i = 0; i < 4; i++) results.push(await rateLimit('t:a', 3, 3600))
    expect(results).toEqual([true, true, true, false])
  })

  it('counts each key separately', async () => {
    for (let i = 0; i < 3; i++) await rateLimit('t:a', 3, 3600)
    expect(await rateLimit('t:b', 3, 3600)).toBe(true)
  })

  it('cannot be called by the public anon role (Supabase exposes functions over REST)', async () => {
    await expect(
      db().begin(async (tx) => {
        await tx`set local role anon`
        await tx`select hit_rate_limit('x', 1, 60)`
      }),
    ).rejects.toThrow(/permission denied/)
  })
})
