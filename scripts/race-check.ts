/**
 * Booking races on a REAL Postgres (PGlite has one connection, so tests/db cannot run two
 * transactions at once). Creates a throwaway database, applies supabase/migrations, runs the
 * scenarios with parallel connections, drops the database. Never point it at production.
 *
 *   RACE_DB_URL=postgres://postgres@127.0.0.1:5432/postgres npx tsx scripts/race-check.ts
 *
 * Exit code 1 if any scenario gives a wrong answer. Results are in docs/QA.md.
 */
import { randomUUID } from 'node:crypto'
import postgres, { type Sql } from 'postgres'
import { migrate } from './migrate'

type Result = { booking_id: string | null; error: string | null }

async function fixtures(sql: Sql, capacity: number) {
  const [org] = await sql<{ id: string }[]>`
    insert into orgs (place_id, name, kind, source, verified_status, is_demo)
    values ('temirtau', 'Race check', 'business', 'race-check', 'verified', true) returning id`
  const [opp] = await sql<{ id: string }[]>`
    insert into opportunities (place_id, org_id, kind, title_ru, starts_at, duration_minutes, capacity, group_format, is_demo)
    values ('temirtau', ${org!.id}, 'job_shadow', 'Race check', now() + interval '1 day', 60, ${capacity}, 'group', true) returning id`
  return opp!.id
}

async function session(sql: Sql) {
  const [s] = await sql<{ id: string }[]>`
    insert into student_sessions (token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts, is_demo)
    values (${randomUUID()}, ${randomUUID()}, 'temirtau', 'ru', '10', '{it}', 0, true) returning id`
  return s!.id
}

const book = (sql: Sql, opp: string, sessionId: string, key: string) =>
  sql<Result[]>`select * from book_opportunity(${opp}, ${sessionId}, ${key}, null, ${randomUUID()}, now() + interval '1 day')`.then((r) => r[0]!)

/**
 * Holds the invitation's row lock while the calls start, so every call is past its first
 * idempotency check and waits on the lock: the worst case of truly simultaneous taps.
 */
async function together(sql: Sql, opp: string, calls: (() => Promise<Result>)[]): Promise<Result[]> {
  const gate = await sql.reserve()
  await gate`begin`
  await gate`select 1 from opportunities where id = ${opp} for update`
  const running = calls.map((c) => c())
  await new Promise((r) => setTimeout(r, 300))
  await gate`commit`
  gate.release()
  return Promise.all(running)
}

async function main() {
  const base = process.env.RACE_DB_URL
  if (!base) throw new Error('RACE_DB_URL is not set (a local Postgres, never production)')
  const admin = postgres(base, { max: 1, onnotice: () => {} })
  const name = `tandau_race_${Date.now()}`
  await admin.unsafe(`create database ${name}`)
  const url = new URL(base)
  url.pathname = `/${name}`
  const sql = postgres(url.toString(), { max: 20, prepare: false, onnotice: () => {} })
  let failed = false
  const check = (label: string, ok: boolean, detail: unknown) => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${JSON.stringify(detail)}`)
    if (!ok) failed = true
  }
  try {
    await migrate(sql)

    // 1. Same key from the same student ten times at once (double tap, offline queue + retry).
    {
      const opp = await fixtures(sql, 5)
      const s = await session(sql)
      const key = randomUUID()
      const r = await together(sql, opp, Array.from({ length: 10 }, () => () => book(sql, opp, s, key)))
      const ids = new Set(r.map((x) => x.booking_id))
      const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from bookings where opportunity_id = ${opp}`
      check('same key x10: one booking, every answer is that booking', ids.size === 1 && !ids.has(null) && n === 1, {
        errors: r.map((x) => x.error).filter(Boolean),
        rows: n,
      })
    }

    // 2. Ten students, two seats.
    {
      const opp = await fixtures(sql, 2)
      const students = await Promise.all(Array.from({ length: 10 }, () => session(sql)))
      const r = await together(sql, opp, students.map((s) => () => book(sql, opp, s, randomUUID())))
      const ok = r.filter((x) => x.booking_id).length
      const full = r.filter((x) => x.error === 'capacity_full').length
      const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from bookings where opportunity_id = ${opp}`
      check('10 students, 2 seats: 2 bookings, 8 capacity_full', ok === 2 && full === 8 && n === 2, { ok, full, rows: n })
    }

    // 3. One student, five different keys at once (two tabs): one booking.
    {
      const opp = await fixtures(sql, 5)
      const s = await session(sql)
      const r = await together(sql, opp, Array.from({ length: 5 }, () => () => book(sql, opp, s, randomUUID())))
      const ok = r.filter((x) => x.booking_id).length
      const dup = r.filter((x) => x.error === 'already_booked').length
      check('one student, 5 keys: 1 booking, 4 already_booked', ok === 1 && dup === 4, { ok, dup })
    }
  } finally {
    await sql.end()
    await admin.unsafe(`drop database ${name}`)
    await admin.end()
  }
  process.exit(failed ? 1 : 0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
