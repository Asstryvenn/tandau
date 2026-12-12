import 'server-only'
import postgres, { type Sql } from 'postgres'

let client: Sql | null = null

/**
 * Postgres client. In production DATABASE_URL points to the Supabase
 * transaction pooler (port 6543), which does not support prepared statements.
 * All queries are tagged templates, so values are always sent as parameters.
 */
export function db(): Sql {
  if (!client) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error('DATABASE_URL is not set')
    client = postgres(url, {
      prepare: false,
      max: Number(process.env.DB_POOL_MAX ?? 3),
      idle_timeout: 20,
      connect_timeout: 10,
      onnotice: () => {},
    })
  }
  return client
}

/** For tests: swap in a client connected to the local test database. */
export function setDbForTests(sql: Sql | null): void {
  client = sql
}
