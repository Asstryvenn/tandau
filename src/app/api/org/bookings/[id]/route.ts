import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { orgBookingAction } from '@/server/repos/org'
import { orgBookingActionSchema } from '@/lib/validation/org'

/** The host answers a booking of their own organization; any other booking reads as 404. */
export const PATCH = handle(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const actor = await requireActor(request, ['org'])
  if (actor.role !== 'org') throw new HttpError(403, 'forbidden')
  const { id } = await params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  const input = await readJson(request, orgBookingActionSchema)
  return NextResponse.json({ status: await orgBookingAction(actor.orgId, id, input) })
})
