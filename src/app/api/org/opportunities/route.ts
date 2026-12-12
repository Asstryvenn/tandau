import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { createOrgOpportunity } from '@/server/repos/org'
import { orgOppCreateSchema } from '@/lib/validation/org'

export const POST = handle(async (request: NextRequest) => {
  const actor = await requireActor(request, ['org'])
  if (actor.role !== 'org') throw new HttpError(403, 'forbidden')
  const input = await readJson(request, orgOppCreateSchema)
  return NextResponse.json({ id: await createOrgOpportunity(actor.orgId, input) }, { status: 201 })
})
