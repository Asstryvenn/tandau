import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { getSessionFromRequest } from '@/server/session'
import { saveFeedback } from '@/server/repos/feedback'
import { feedbackSchema } from '@/lib/validation/booking'

/** Feedback after a held meeting: from the student (session cookie) or the host (cabinet cookie). */
export const POST = handle(async (request: NextRequest) => {
  const input = await readJson(request, feedbackSchema)
  if (input.author === 'student') {
    const session = await getSessionFromRequest(request)
    if (!session) throw new HttpError(401, 'unauthorized')
    await saveFeedback({ sessionId: session.id }, input)
  } else {
    const actor = await requireActor(request, ['org'])
    if (actor.role !== 'org') throw new HttpError(403, 'forbidden')
    await saveFeedback({ orgId: actor.orgId }, input)
  }
  return NextResponse.json({ ok: true }, { status: 201 })
})
