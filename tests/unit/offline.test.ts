import { describe, expect, it } from 'vitest'
import { flush, memoryStore, type Outgoing } from '@/lib/offline/queue'
import { detectLite } from '@/lib/lite'

const item = (id: string, createdAt: number): Outgoing => ({ id, url: '/api/bookings', body: { idempotencyKey: id }, label: id, lang: 'ru', createdAt })
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status })

describe('outbox', () => {
  it('sends in the order the student made them', async () => {
    const store = memoryStore([item('b', 2), item('a', 1), item('c', 3)])
    const seen: string[] = []
    const r = await flush(store, async (_u, init) => {
      seen.push(JSON.parse(String(init.body)).idempotencyKey)
      return reply(201, { bookingId: 'x' })
    })
    expect(seen).toEqual(['a', 'b', 'c'])
    expect(r.sent.map((s) => s.item.id)).toEqual(['a', 'b', 'c'])
    expect(await store.all()).toHaveLength(0)
  })

  it('a 4xx answer drops the item and keeps the reason; 5xx keeps it for later', async () => {
    const store = memoryStore([item('full', 1), item('down', 2)])
    const r = await flush(store, async (_u, init) =>
      JSON.parse(String(init.body)).idempotencyKey === 'full' ? reply(409, { error: { code: 'capacity_full' } }) : reply(503),
    )
    expect(r.dropped.map((d) => d.item.id)).toEqual(['full'])
    expect(r.dropped[0]!.body).toEqual({ error: { code: 'capacity_full' } })
    expect(r.kept).toBe(1)
    expect((await store.all()).map((i) => i.id)).toEqual(['down'])
  })

  it('no network keeps everything that is left', async () => {
    const store = memoryStore([item('a', 1), item('b', 2)])
    const r = await flush(store, async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(r).toEqual({ sent: [], dropped: [], kept: 2 })
    expect(await store.all()).toHaveLength(2)
  })
})

describe('light mode', () => {
  it('turns on for data saver, slow networks and phones with little memory', () => {
    expect(detectLite({ connection: { saveData: true } })).toBe(true)
    expect(detectLite({ connection: { effectiveType: '3g' } })).toBe(true)
    expect(detectLite({ deviceMemory: 2 })).toBe(true)
    expect(detectLite({ connection: { effectiveType: '4g' }, deviceMemory: 4 })).toBe(false)
    expect(detectLite({})).toBe(false)
  })
})
