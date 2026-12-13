import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { getSessionFromRequest } from '@/server/session'
import { getStudentBooking, studentAction } from '@/server/repos/bookings'
import { bookingActionSchema } from '@/lib/validation/booking'
import { notifyLater } from '@/server/telegram'

type Ctx = { params: Promise<{ id: string }> }

async function own(request: NextRequest, { params }: Ctx) {
  const session = await getSessionFromRequest(request)
  if (!session) throw new HttpError(401, 'unauthorized')
  const { id } = await params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  return { session, id }
}

/** Only the student who booked sees it; for anyone else it does not exist. */
export const GET = handle(async (request: NextRequest, ctx: Ctx) => {
  const { session, id } = await own(request, ctx)
  const booking = await getStudentBooking(session.id, id, session.lang)
  if (!booking) throw new HttpError(404, 'not_found')
  return NextResponse.json({ booking })
})

export const PATCH = handle(async (request: NextRequest, ctx: Ctx) => {
  const { session, id } = await own(request, ctx)
  const { action } = await readJson(request, bookingActionSchema)
  const status = await studentAction(session.id, id, action)
  notifyLater({ type: action === 'cancel' ? 'booking_cancelled' : 'time_accepted', bookingId: id }, new URL(request.url).origin)
  return NextResponse.json({ status })
})
