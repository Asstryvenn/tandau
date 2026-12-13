import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { saveSus } from '@/server/repos/research'
import { susSchema } from '@/lib/validation/research'

export const POST = handle(async (request: NextRequest, ctx: RouteContext<'/api/admin/research/sessions/[id]/sus'>) => {
  const actor = (await requireActor(request, ['admin', 'demo'])) as { role: StaffRole }
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  const { answers } = await readJson(request, susSchema)
  return NextResponse.json(await saveSus(actor, id, answers), { status: 201 })
})
