import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { roleForPassword, setStaffCookie } from '@/server/auth'
import { loginSchema } from '@/lib/validation/admin'

/** Staff login: the admin password (hash in env) or the public demo password for the jury. */
export const POST = handle(async (request: NextRequest) => {
  if (!(await rateLimit(`staff:login:${clientKey(request)}`, 10, 900))) throw new HttpError(429, 'rate_limited')
  const { password } = await readJson(request, loginSchema)
  const role = await roleForPassword(password)
  if (!role) throw new HttpError(401, 'wrong_password')
  const response = NextResponse.json({ role })
  setStaffCookie(response, role)
  return response
})
