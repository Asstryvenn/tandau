import { describe, expect, it } from 'vitest'
import { db } from '@/server/db'

describe('database schema', () => {
  it('has Row Level Security enabled on every table', async () => {
    const rows = await db()<{ relname: string }[]>`
      select relname from pg_class
      where relkind = 'r' and relnamespace = 'public'::regnamespace
        and relname <> '_local_migrations' and not relrowsecurity`
    expect(rows.map((r) => r.relname)).toEqual([])
  })

  it('gives the public anon role no access to bookings', async () => {
    await expect(
      db().begin(async (tx) => {
        await tx`set local role anon`
        await tx`select * from bookings`
      }),
    ).rejects.toThrow(/permission denied/)
  })

  it('seeds Temirtau as the active place and big cities only for comparison', async () => {
    const rows = await db()<{ id: string; is_active: boolean; is_comparison: boolean }[]>`
      select id, is_active, is_comparison from places order by id`
    expect(rows).toEqual([
      { id: 'almaty', is_active: false, is_comparison: true },
      { id: 'astana', is_active: false, is_comparison: true },
      { id: 'temirtau', is_active: true, is_comparison: false },
    ])
  })
})
