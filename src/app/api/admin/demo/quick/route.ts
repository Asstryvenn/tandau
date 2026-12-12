import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { quickDemo } from '@/server/repos/admin'
import { z } from 'zod'

/** One click for the jury: a test organization with one invitation, all marked as demo. */
export const POST = handle(async (request: NextRequest) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  await readJson(request, z.object({}))
  return NextResponse.json(await quickDemo(actor), { status: 201 })
})
