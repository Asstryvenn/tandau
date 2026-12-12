import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError } from '@/server/http'
import { clearSessionCookie, deleteSession, getSessionFromRequest, publicSession } from '@/server/session'

export const GET = handle(async (request: NextRequest) => {
  const session = await getSessionFromRequest(request)
  if (!session) throw new HttpError(401, 'unauthorized')
  return NextResponse.json({ session: publicSession(session) })
})

/** "Delete my answers": everything tied to this session is removed. */
export const DELETE = handle(async (request: NextRequest) => {
  const session = await getSessionFromRequest(request)
  if (!session) throw new HttpError(401, 'unauthorized')
  await deleteSession(session.id)
  const response = new NextResponse(null, { status: 204 })
  clearSessionCookie(response)
  return response
})
