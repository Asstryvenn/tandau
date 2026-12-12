import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { createOrg, listOrgs } from '@/server/repos/admin'
import { orgCreateSchema } from '@/lib/validation/admin'

export const GET = handle(async (request: NextRequest) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  return NextResponse.json({ orgs: await listOrgs(actor) })
})

export const POST = handle(async (request: NextRequest) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  const input = await readJson(request, orgCreateSchema)
  return NextResponse.json(await createOrg(actor, input), { status: 201 })
})
