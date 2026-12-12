import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { setOrgCookie } from '@/server/auth'
import { checkOrgLoginToken } from '@/server/repos/org'
import { orgLoginSchema } from '@/lib/validation/org'

/** Exchanges a sign-in link for a cabinet cookie. A button press, not a page view: link previews in messengers don't sign in. */
export const POST = handle(async (request: NextRequest) => {
  if (!(await rateLimit(`org:login:${clientKey(request)}`, 20, 900))) throw new HttpError(429, 'rate_limited')
  const { token } = await readJson(request, orgLoginSchema)
  const found = await checkOrgLoginToken(token)
  if (found === 'expired') throw new HttpError(410, 'link_expired')
  if (!found) throw new HttpError(404, 'not_found')
  const response = NextResponse.json({ orgId: found.orgId })
  setOrgCookie(response, found.orgId)
  return response
})
