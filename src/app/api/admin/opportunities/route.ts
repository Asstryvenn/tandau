import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { createOpportunity, listOpportunities } from '@/server/repos/admin'
import { oppCreateSchema } from '@/lib/validation/admin'

export const GET = handle(async (request: NextRequest) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  return NextResponse.json({ opportunities: await listOpportunities(actor) })
})

export const POST = handle(async (request: NextRequest) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  const input = await readJson(request, oppCreateSchema)
  return NextResponse.json(await createOpportunity(actor, input), { status: 201 })
})
