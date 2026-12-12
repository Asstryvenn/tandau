import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { getSessionFromRequest } from '@/server/session'
import { rotateParentLink } from '@/server/repos/bookings'

/** A fresh link for the parent card; the old link stops working. */
export const POST = handle(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const session = await getSessionFromRequest(request)
  if (!session) throw new HttpError(401, 'unauthorized')
  const { id } = await params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  await readJson(request, z.object({}))
  const token = await rotateParentLink(session.id, id)
  return NextResponse.json({ parentPath: `/${session.lang}/p/${token}` })
})
