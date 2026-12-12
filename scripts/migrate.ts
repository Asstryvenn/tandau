import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Sql } from 'postgres'

// Scripts and tests always run from the repository root.
const ROOT = process.cwd()

/**
 * Applies supabase/migrations/*.sql in name order to a LOCAL database
 * (PGlite or plain Postgres). Production migrations are applied through Supabase.
 */
export async function migrate(sql: Sql, log: (line: string) => void = () => {}): Promise<void> {
  await sql.unsafe(readFileSync(join(ROOT, 'scripts/local-bootstrap.sql'), 'utf8'))
  await sql`create table if not exists _local_migrations (name text primary key, applied_at timestamptz not null default now())`
  const done = new Set((await sql<{ name: string }[]>`select name from _local_migrations`).map((r) => r.name))
  const dir = join(ROOT, 'supabase/migrations')
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue
    await sql.begin(async (tx) => {
      await tx.unsafe(readFileSync(join(dir, name), 'utf8'))
      await tx`insert into _local_migrations (name) values (${name})`
    })
    log(`applied ${name}`)
  }
}

/** Loads supabase/seed/*.sql (demo data, all rows is_demo = true). */
export async function seedDemo(sql: Sql): Promise<void> {
  const dir = join(ROOT, 'supabase/seed')
  let files: string[] = []
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
  } catch {
    return
  }
  for (const name of files) await sql.unsafe(readFileSync(join(dir, name), 'utf8'))
}
