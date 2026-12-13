import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { linkTokenSchema } from '@/lib/validation/params'
import { handle, HttpError, readJson } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { ackParent } from '@/server/repos/bookings'
import { notifyLater } from '@/server/telegram'

/** "I know about it". Repeating it changes nothing. */
export const POST = handle(async (request: NextRequest, { params }: { params: Promise<{ token: string }> }) => {
  if (!(await rateLimit(`parent:${clientKey(request)}`, 60, 900))) throw new HttpError(429, 'rate_limited')
  const { token } = await params
  if (!linkTokenSchema.safeParse(token).success) throw new HttpError(404, 'not_found')
  await readJson(request, z.object({}))
  const result = await ackParent(token)
  if (result === null) throw new HttpError(404, 'not_found')
  if (result === 'expired') throw new HttpError(410, 'link_expired')
  if (result.first) notifyLater({ type: 'parent_ack', bookingId: result.bookingId }, new URL(request.url).origin)
  return NextResponse.json({ ok: true })
})
