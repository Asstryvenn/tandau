import type { TestProject } from 'vitest/node'
import postgres from 'postgres'
import { startLocalDb, type LocalDb } from '../../scripts/local-db'
import { migrate } from '../../scripts/migrate'

let local: LocalDb | undefined

/** Starts an in-memory Postgres (PGlite) once for the whole test run and migrates it. */
export async function setup(project: TestProject) {
  local = await startLocalDb(54330)
  const sql = postgres(local.url, { max: 1, prepare: false, onnotice: () => {} })
  await migrate(sql)
  await sql.end()
  project.provide('databaseUrl', local.url)
}

export async function teardown() {
  await local?.stop()
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string
  }
}
