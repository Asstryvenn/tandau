'use client'

import type { Dictionary } from '@/i18n/dictionaries'
import { apiErrorText } from '@/lib/client/api-error'

type Errors = Dictionary['errors']

/** randomUUID needs a recent browser; older Android WebViews get the same from getRandomValues. */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40
  b[8] = (b[8]! & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/**
 * JSON request to our API; returns data or a ready-to-show error text (offline aware).
 * `network: true` means the request never reached the server, so it is safe to try again later.
 */
export async function send(
  url: string,
  method: string,
  body: unknown,
  errors: Errors,
): Promise<{ data: any; error: string | null; network?: true }> { // eslint-disable-line @typescript-eslint/no-explicit-any -- each caller reads its own response shape
  try {
    const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => null)
    return res.ok ? { data, error: null } : { data: null, error: apiErrorText(data, errors) }
  } catch {
    return { data: null, error: navigator.onLine ? errors.internal : errors.offline, network: true }
  }
}
