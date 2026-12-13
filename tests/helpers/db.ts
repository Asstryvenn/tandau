import { db } from '@/server/db'

/** Tables with reference data that tests must not wipe (seeded by migrations). */
const KEEP = new Set(['places', 'conditions', 'condition_tags', 'facts', 'wage_stats', '_local_migrations'])

/** Empties every other table so each test starts from a clean state. */
export async function resetDb(): Promise<void> {
  const sql = db()
  const tables = await sql<{ tablename: string }[]>`
    select tablename from pg_tables where schemaname = 'public'`
  const names = tables.map((t) => t.tablename).filter((t) => !KEEP.has(t))
  if (names.length) await sql.unsafe(`truncate ${names.map((n) => `"${n}"`).join(', ')} restart identity cascade`)
}
