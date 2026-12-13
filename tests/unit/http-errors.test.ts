import { afterEach, describe, expect, it, vi } from 'vitest'
import { handle, HttpError } from '@/server/http'

/** Shaped like postgres.js PostgresError: `detail` can hold a whole row ("Failing row contains (…)"). */
function pgError(code: string, extra: Record<string, unknown> = {}) {
  return Object.assign(new Error('new row for relation "bookings" violates check constraint "bookings_nickname_check"'), {
    name: 'PostgresError',
    code,
    severity: 'ERROR',
    detail: 'Failing row contains (Арман 87011234567, my answer about the task).',
    table_name: 'bookings',
    constraint_name: 'bookings_nickname_check',
    ...extra,
  })
}

const run = (error: unknown) => handle(async () => Promise.reject(error))()

describe('handle(): database errors', () => {
  afterEach(() => vi.restoreAllMocks())

  it('a unique violation is a 409 conflict, a check violation a 400, in the common error shape', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const dup = await run(pgError('23505'))
    expect(dup.status).toBe(409)
    expect(await dup.json()).toEqual({ error: { code: 'conflict', messageKey: 'errors.conflict' } })
    const check = await run(pgError('23514'))
    expect(check.status).toBe(400)
    expect(await check.json()).toEqual({ error: { code: 'validation_failed', messageKey: 'errors.validation_failed' } })
  })

  it('no database connection is a 503 the client may retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    for (const code of ['ECONNREFUSED', 'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', '53300', '57P01']) {
      const res = await run(Object.assign(new Error('connect failed'), { code }))
      expect(res.status, code).toBe(503)
      expect(res.headers.get('retry-after'), code).toBe('5')
      expect((await res.json()).error.code).toBe('db_unavailable')
    }
  })

  it('logs the error code and table, never the row or the query parameters', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await run(pgError('23514', { parameters: ['Арман 87011234567'] }))
    const printed = log.mock.calls.map((args) => args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')).join('\n')
    expect(printed).toContain('23514')
    expect(printed).toContain('bookings')
    expect(printed).not.toContain('87011234567')
    expect(printed).not.toContain('Failing row')
  })

  it('an unknown error stays a 500 without details; HttpError passes through unchanged', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await run(new Error('boom'))
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: { code: 'internal', messageKey: 'errors.internal' } })
    expect((await run(new HttpError(404, 'not_found'))).status).toBe(404)
  })
})
