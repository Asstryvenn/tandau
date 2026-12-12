import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { updateOrg } from '@/server/repos/admin'
import { orgPatchSchema } from '@/lib/validation/admin'

export const PATCH = handle(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  const { id } = await params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  await updateOrg(actor, id, await readJson(request, orgPatchSchema))
  return NextResponse.json({ ok: true })
})
