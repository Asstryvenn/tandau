import 'server-only'
import { db } from '@/server/db'
import { hashIp } from '@/server/crypto'

/** true while `key` has made at most `limit` calls in the current window of `windowSec` seconds. */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const [row] = await db()<{ ok: boolean }[]>`select hit_rate_limit(${key}, ${limit}, ${windowSec}) as ok`
  return row?.ok ?? false
}

/** Hashed client IP. On Vercel the first x-forwarded-for entry is the client. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = forwarded || request.headers.get('x-real-ip') || 'unknown'
  return hashIp(ip)
}
