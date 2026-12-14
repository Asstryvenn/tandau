/**
 * Applies supabase/migrations to the database in DATABASE_URL (read from .env.local), then
 * loads the demo data (is_demo = true) once. Run: npx tsx scripts/remote-migrate.ts
 * Use the Supabase "Session pooler" or direct URI (port 5432) for DDL.
 */
import { readFileSync, existsSync } from 'node:fs'
import postgres from 'postgres'
import { migrate, seedDemo } from './migrate'

if (existsSync('.env.local'))
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/)
    if (m && !process.env[m[1]!]) process.env[m[1]!] = m[2]!.trim()
  }
const url = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is empty in .env.local')
const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {}, ssl: 'require' })
await migrate(sql, (line) => console.log(line))
const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from orgs where is_demo`
if (n === 0) {
  await seedDemo(sql)
  console.log('demo data loaded (is_demo = true)')
}
await sql.end()
console.log('done')
