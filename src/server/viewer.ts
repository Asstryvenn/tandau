import 'server-only'
import { cookies } from 'next/headers'
import { connection, type NextRequest } from 'next/server'
import { db } from '@/server/db'
import { ORG_COOKIE, readOrgToken, readStaffToken, STAFF_COOKIE } from '@/server/auth'
import { hashSecret } from '@/server/crypto'
import { SESSION_COOKIE, type StudentSession } from '@/server/session'

type DemoFlag = Pick<StudentSession, 'isDemo'> | null

/**
 * Whether this viewer may see test (demo) organizations, invitations, mentors and career paths.
 * Only the team and the jury do: a staff cookie, a test student session (made after a staff
 * sign-in), or the cabinet of a test organization. A real student never sees test rows, so
 * nothing written under the public demo password reaches them.
 */
async function seesDemo(
  staff: string | undefined,
  org: string | undefined,
  session: DemoFlag | (() => Promise<DemoFlag>),
): Promise<boolean> {
  if (readStaffToken(staff)) return true
  if ((typeof session === 'function' ? await session() : session)?.isDemo) return true
  const orgId = readOrgToken(org)
  if (!orgId) return false
  const [row] = await db()<{ is_demo: boolean }[]>`select is_demo from orgs where id = ${orgId}`
  return row?.is_demo === true
}

/** Reads only the test flag of the session behind a cookie (no "last seen" update). */
async function sessionFlag(token: string | undefined): Promise<DemoFlag> {
  if (!token || token.length > 100) return null
  const [row] = await db()<{ isDemo: boolean }[]>`
    select is_demo as "isDemo" from student_sessions where token_hash = ${hashSecret(token)} and expires_at > now()`
  return row ?? null
}

/** For server components. Pass the session if the page already loaded it; otherwise it is looked up. */
export async function pageSeesDemo(session?: DemoFlag): Promise<boolean> {
  await connection()
  const jar = await cookies()
  const lookup = () => sessionFlag(jar.get(SESSION_COOKIE)?.value)
  return seesDemo(jar.get(STAFF_COOKIE)?.value, jar.get(ORG_COOKIE)?.value, session === undefined ? lookup : session)
}

/** For route handlers. Pass the session if the handler already loaded it; otherwise it is looked up. */
export function requestSeesDemo(request: NextRequest, session?: DemoFlag): Promise<boolean> {
  const lookup = () => sessionFlag(request.cookies.get(SESSION_COOKIE)?.value)
  return seesDemo(request.cookies.get(STAFF_COOKIE)?.value, request.cookies.get(ORG_COOKIE)?.value, session === undefined ? lookup : session)
}

/** A student session started on a phone where the team or the jury is signed in is a test session. */
export function startsTestSession(request: NextRequest): boolean {
  return readStaffToken(request.cookies.get(STAFF_COOKIE)?.value) !== null
}
