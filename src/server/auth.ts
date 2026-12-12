import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { connection, type NextRequest, type NextResponse } from 'next/server'
import { HttpError } from '@/server/http'
import { verifyPassword } from '@/lib/password'

export { hashPassword } from '@/lib/password'

export const STAFF_COOKIE = 'tandau_staff'
const STAFF_TTL_SEC = 12 * 3600

export type StaffRole = 'admin' | 'demo'
export type Actor = { role: StaffRole } | { role: 'org'; orgId: string }

function sameText(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Which role a password opens: the team's admin password or the public demo password for the jury. */
export async function roleForPassword(password: string): Promise<StaffRole | null> {
  if (await verifyPassword(password, process.env.ADMIN_PASSWORD_HASH)) return 'admin'
  const demo = process.env.DEMO_PASSWORD
  if (demo && sameText(password, demo)) return 'demo'
  return null
}

function sign(payload: string): string {
  const secret = process.env.SESSION_SECRET
  if (!secret || secret.length < 16) throw new Error('SESSION_SECRET is missing or too short')
  return createHmac('sha256', `staff:${secret}`).update(payload).digest('base64url')
}

/** Cookie value "role.expires.signature": cannot be changed without SESSION_SECRET. */
export function staffToken(role: StaffRole, now = Date.now()): string {
  const payload = `${role}.${Math.floor(now / 1000) + STAFF_TTL_SEC}`
  return `${payload}.${sign(payload)}`
}

export function readStaffToken(value: string | undefined, now = Date.now()): StaffRole | null {
  const [role, exp, signature] = value?.split('.') ?? []
  if ((role !== 'admin' && role !== 'demo') || !exp || !signature) return null
  if (!sameText(signature, sign(`${role}.${exp}`))) return null
  if (Number(exp) * 1000 < now) return null
  return role
}

export function setStaffCookie(response: NextResponse, role: StaffRole): void {
  response.cookies.set(STAFF_COOKIE, staffToken(role), {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: STAFF_TTL_SEC,
  })
}

export function clearStaffCookie(response: NextResponse): void {
  response.cookies.set(STAFF_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 })
}

/** The caller's role or 401/403. Employer ('org') access is added with the employer cabinet. */
export async function requireActor(request: NextRequest, allowed: Actor['role'][]): Promise<Actor> {
  const role = readStaffToken(request.cookies.get(STAFF_COOKIE)?.value)
  if (!role) throw new HttpError(401, 'unauthorized')
  if (!allowed.includes(role)) throw new HttpError(403, 'forbidden')
  return { role }
}

/** The demo role may only touch test rows. */
export function assertCanTouch(actor: Actor, row: { is_demo: boolean }): void {
  if (actor.role === 'demo' && !row.is_demo) throw new HttpError(403, 'forbidden')
}

/** The staff role of the current page request (server components), or null. */
export async function getStaffRole(): Promise<StaffRole | null> {
  // Expiry check reads the clock: render at request time, never in a prefetch prerender.
  await connection()
  return readStaffToken((await cookies()).get(STAFF_COOKIE)?.value)
}
