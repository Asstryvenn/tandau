import { afterAll, inject } from 'vitest'
import postgres from 'postgres'
import { setDbForTests } from '@/server/db'

// Each test file gets one connection to the shared test database.
const sql = postgres(inject('databaseUrl'), { max: 1, prepare: false, onnotice: () => {} })
setDbForTests(sql)
process.env.SESSION_SECRET ??= 'test-session-secret-at-least-32-characters-long'
process.env.IP_HASH_SALT ??= 'test-ip-salt'

afterAll(async () => {
  setDbForTests(null)
  await sql.end()
})
