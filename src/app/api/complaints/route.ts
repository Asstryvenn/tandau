import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { getSessionFromRequest } from '@/server/session'
import { createComplaint } from '@/server/repos/complaints'
import { complaintSchema } from '@/lib/validation/booking'

/** Anyone (student or parent) can complain; no account needed. */
export const POST = handle(async (request: NextRequest) => {
  if (!(await rateLimit(`complaint:${clientKey(request)}`, 10, 3600))) throw new HttpError(429, 'rate_limited')
  const input = await readJson(request, complaintSchema)
  const session = await getSessionFromRequest(request)
  return NextResponse.json(await createComplaint(input, session?.id ?? null), { status: 201 })
})
