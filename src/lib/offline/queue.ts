/**
 * Outbox for requests made without network (for now: bookings). Each item carries its idempotency key,
 * so sending it twice books once. Order is kept; a 4xx answer drops the item (retrying will not help),
 * a 5xx/429 or no network keeps it for the next try.
 */
export type Outgoing = {
  id: string // the request's idempotencyKey
  url: string
  body: unknown
  label: string // what the student booked, to tell them later
  lang: 'kk' | 'ru'
  createdAt: number
}

export interface OutboxStore {
  all(): Promise<Outgoing[]>
  put(item: Outgoing): Promise<void>
  remove(id: string): Promise<void>
}

export type FlushResult = {
  sent: { item: Outgoing; data: unknown }[]
  dropped: { item: Outgoing; body: unknown }[]
  kept: number
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>

export async function flush(store: OutboxStore, fetchFn: FetchFn): Promise<FlushResult> {
  const items = (await store.all()).sort((a, b) => a.createdAt - b.createdAt)
  const result: FlushResult = { sent: [], dropped: [], kept: 0 }
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!
    let res: Response
    try {
      res = await fetchFn(item.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(item.body) })
    } catch {
      // Still no network: keep this and everything after it.
      result.kept += items.length - i
      break
    }
    const data = await res.json().catch(() => null)
    if (res.ok) {
      await store.remove(item.id)
      result.sent.push({ item, data })
    } else if (res.status >= 500 || res.status === 429) {
      result.kept++
    } else {
      await store.remove(item.id)
      result.dropped.push({ item, body: data })
    }
  }
  return result
}

export function memoryStore(initial: Outgoing[] = []): OutboxStore {
  const map = new Map(initial.map((i) => [i.id, i]))
  return {
    all: async () => [...map.values()],
    put: async (item) => void map.set(item.id, item),
    remove: async (id) => void map.delete(id),
  }
}

/** The real store: IndexedDB survives closing the browser, unlike sessionStorage. */
export function idbStore(): OutboxStore {
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('tandau', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('outbox', { keyPath: 'id' })
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  const run = <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) =>
    open().then(
      (db) =>
        new Promise<T>((resolve, reject) => {
          const req = fn(db.transaction('outbox', mode).objectStore('outbox'))
          req.onsuccess = () => resolve(req.result)
          req.onerror = () => reject(req.error)
        }),
    )
  return {
    all: () => run<Outgoing[]>('readonly', (s) => s.getAll() as IDBRequest<Outgoing[]>),
    put: (item) => run('readwrite', (s) => s.put(item)).then(() => undefined),
    remove: (id) => run('readwrite', (s) => s.delete(id)).then(() => undefined),
  }
}

export const OUTBOX_EVENT = 'tandau:outbox'

/** "Delete my data" also empties this phone: unsent bookings, saved pages and parent links in this tab. */
export async function clearDevice(): Promise<void> {
  try {
    sessionStorage.clear()
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('tandau')
      req.onsuccess = req.onerror = req.onblocked = () => resolve()
    })
    if ('caches' in window) for (const k of await caches.keys()) if (k.endsWith('-pages')) await caches.delete(k)
  } catch {
    // Storage blocked by the browser: then nothing was stored either.
  }
}
