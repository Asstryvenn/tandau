import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { createSession, publicSession, setSessionCookie } from '@/server/session'
import { sessionInputSchema } from '@/lib/validation/session'
import { startsTestSession } from '@/server/viewer'

/** The product works in one place for now; places are data, not code. */
const ACTIVE_PLACE = 'temirtau'

// 60 per hour per network: a whole class behind one school router can start together.
const CREATE_LIMIT = 60

/**
 * Onboarding finished: create an anonymous session and hand out its recovery code once.
 * On a phone where the team or the jury is signed in, the session is a test one: it sees
 * and books test invitations and is counted apart from real students.
 */
export const POST = handle(async (request: NextRequest) => {
  if (!(await rateLimit(`session:create:${clientKey(request)}`, CREATE_LIMIT, 3600))) throw new HttpError(429, 'rate_limited')
  const input = await readJson(request, sessionInputSchema)
  const { session, token, recoveryCode } = await createSession({ ...input, placeId: ACTIVE_PLACE, isDemo: startsTestSession(request) })
  const response = NextResponse.json({ recoveryCode, session: publicSession(session) }, { status: 201 })
  setSessionCookie(response, token)
  return response
})
