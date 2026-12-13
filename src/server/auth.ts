import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { connection, type NextRequest, type NextResponse } from 'next/server'
import { HttpError } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { verifyPassword } from '@/lib/password'

export { hashPassword } from '@/lib/password'

export const STAFF_COOKIE = 'tandau_staff'
const STAFF_TTL_SEC = 12 * 3600

export type StaffRole = 'admin' | 'demo'
export type Actor = { role: StaffRole } | { role: 'org'; orgId: string }

export function sameText(a: string, b: string): boolean {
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

/** The demo password is public (README): its writes are limited per address, so nobody can flood the database with test rows. */
const DEMO_WRITES_PER_HOUR = 200

/** The caller's role or 401/403. Staff cookie first; an employer cookie only where 'org' is allowed. */
export async function requireActor(request: NextRequest, allowed: Actor['role'][]): Promise<Actor> {
  const role = readStaffToken(request.cookies.get(STAFF_COOKIE)?.value)
  if (role && allowed.includes(role)) {
    const writes = request.method !== 'GET' && request.method !== 'HEAD'
    if (role === 'demo' && writes && !(await rateLimit(`demo:write:${clientKey(request)}`, DEMO_WRITES_PER_HOUR, 3600))) {
      throw new HttpError(429, 'rate_limited')
    }
    return { role }
  }
  if (allowed.includes('org')) {
    const orgId = readOrgToken(request.cookies.get(ORG_COOKIE)?.value)
    if (orgId) return { role: 'org', orgId }
  }
  if (role) throw new HttpError(403, 'forbidden')
  throw new HttpError(401, 'unauthorized')
}

// Employer cabinet ----------------------------------------------------------

export const ORG_COOKIE = 'tandau_org'
/** An employer stays signed in for two weeks on their own phone. */
const ORG_TTL_SEC = 14 * 24 * 3600
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** Cookie value "orgId.expires.signature"; signed apart from staff tokens so one can't pass for the other. */
export function orgToken(orgId: string, now = Date.now()): string {
  const payload = `${orgId}.${Math.floor(now / 1000) + ORG_TTL_SEC}`
  return `${payload}.${sign(`org:${payload}`)}`
}

export function readOrgToken(value: string | undefined, now = Date.now()): string | null {
  const [orgId, exp, signature] = value?.split('.') ?? []
  if (!orgId || !UUID.test(orgId) || !exp || !signature) return null
  if (!sameText(signature, sign(`org:${orgId}.${exp}`))) return null
  if (Number(exp) * 1000 < now) return null
  return orgId
}

export function setOrgCookie(response: NextResponse, orgId: string): void {
  // Lax, not Strict: employers open the cabinet from links in Telegram. The API only takes JSON (no form CSRF).
  response.cookies.set(ORG_COOKIE, orgToken(orgId), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: ORG_TTL_SEC })
}

export function clearOrgCookie(response: NextResponse): void {
  response.cookies.set(ORG_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 0 })
}

/** The employer's organization id for the current page request, or null. Still checked against the database by the caller. */
export async function getOrgId(): Promise<string | null> {
  await connection()
  return readOrgToken((await cookies()).get(ORG_COOKIE)?.value)
}

/** The demo role may only touch test rows. */
export function assertCanTouch(actor: Actor, row: { is_demo: boolean }): void {
  if (actor.role === 'demo' && !row.is_demo) throw new HttpError(403, 'forbidden')
}

/**
 * Test data (is_demo) is shown only to a browser signed in as team or jury (decision 103).
 * A real student who never signed in sees real records only, so a test organization created
 * under the public demo password never reaches them.
 */
export function isStaffRequest(request: NextRequest): boolean {
  return readStaffToken(request.cookies.get(STAFF_COOKIE)?.value) !== null
}

/** Same rule for server components. */
export async function canSeeDemo(): Promise<boolean> {
  return (await getStaffRole()) !== null
}

/** The staff role of the current page request (server components), or null. */
export async function getStaffRole(): Promise<StaffRole | null> {
  // Expiry check reads the clock: render at request time, never in a prefetch prerender.
  await connection()
  return readStaffToken((await cookies()).get(STAFF_COOKIE)?.value)
}
