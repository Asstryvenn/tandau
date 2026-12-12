import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { getSessionFromRequest } from '@/server/session'
import { getConditions, saveConditions } from '@/server/repos/conditions'
import { conditionsSchema } from '@/lib/validation/conditions'

export const GET = handle(async (request: NextRequest) => {
  const session = await getSessionFromRequest(request)
  if (!session) throw new HttpError(401, 'unauthorized')
  return NextResponse.json({ conditions: await getConditions(session.id) })
})

/** Saves the student's conditions (replaces the previous list). */
export const PUT = handle(async (request: NextRequest) => {
  const session = await getSessionFromRequest(request)
  if (!session) throw new HttpError(401, 'unauthorized')
  const { conditions } = await readJson(request, conditionsSchema)
  await saveConditions(session.id, conditions)
  return NextResponse.json({ conditions: await getConditions(session.id) })
})
