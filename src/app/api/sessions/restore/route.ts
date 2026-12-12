import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { publicSession, restoreByCode, setSessionCookie } from '@/server/session'
import { restoreSchema } from '@/lib/validation/session'

/** Back to your answers on another phone with the recovery code. Guessing is limited per network. */
export const POST = handle(async (request: NextRequest) => {
  if (!(await rateLimit(`session:restore:${clientKey(request)}`, 10, 15 * 60))) throw new HttpError(429, 'rate_limited')
  const { code } = await readJson(request, restoreSchema)
  const restored = await restoreByCode(code)
  if (!restored) throw new HttpError(404, 'not_found', 'errors.code_not_found')
  const response = NextResponse.json({ session: publicSession(restored.session) })
  setSessionCookie(response, restored.token)
  return response
})
