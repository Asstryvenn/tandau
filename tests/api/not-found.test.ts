import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { DELETE, GET, PATCH, POST, PUT } from '@/app/api/[...path]/route'
import { GET as parentView } from '@/app/api/parent/[token]/route'
import { POST as parentAck } from '@/app/api/parent/[token]/ack/route'

const notFound = { error: { code: 'not_found', messageKey: 'errors.not_found' } }

describe('unknown API addresses', () => {
  it('answer 404 in the common error format for every method, not an HTML page', async () => {
    for (const handler of [GET, POST, PUT, PATCH, DELETE]) {
      const res = await handler()
      expect(res.status).toBe(404)
      expect(res.headers.get('content-type')).toContain('application/json')
      expect(await res.json()).toEqual(notFound)
    }
  })
})

describe('parent link token in the path', () => {
  it('a token that cannot be ours is a 404 before any lookup', async () => {
    for (const token of ['x', 'a'.repeat(101), 'bad token with spaces and ; quotes"']) {
      const ctx = { params: Promise.resolve({ token }) }
      const headers = { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.200' }
      expect((await parentView(new NextRequest('http://localhost/api/parent/x', { headers }), ctx)).status).toBe(404)
      const ack = await parentAck(new NextRequest('http://localhost/api/parent/x/ack', { method: 'POST', headers, body: '{}' }), ctx)
      expect(ack.status).toBe(404)
    }
  })
})
