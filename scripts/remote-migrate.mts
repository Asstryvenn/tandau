/**
 * Applies supabase/migrations to the database in DATABASE_URL (read from .env.local), then
 * loads the demo data (is_demo = true) once. Run: npx tsx scripts/remote-migrate.mts
 * Works with Supabase and with a plain Postgres such as Neon: the Supabase roles anon and
 * authenticated are created first if missing (scripts/local-bootstrap.sql). Use a direct,
 * not pooled, URI for DDL (Neon: DATABASE_URL_UNPOOLED; Supabase: Session pooler, port 5432).
 */
import { readFileSync, existsSync } from 'node:fs'
import postgres from 'postgres'
import { migrate, seedDemo } from './migrate.ts'

if (existsSync('.env.local'))
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/)
    if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.trim()
  }
const url = process.env.DATABASE_URL_UNPOOLED || process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is empty in .env.local')
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: 'require' })
await sql.unsafe(readFileSync('scripts/local-bootstrap.sql', 'utf8'))
await migrate(sql, (line) => console.log(line))
const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from orgs where is_demo`
if (n === 0) {
  await seedDemo(sql)
  console.log('demo data loaded (is_demo = true)')
}
await sql.end()
console.log('done')
