import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { deleteHypothesis, updateHypothesis } from '@/server/repos/research'
import { hypothesisPatchSchema } from '@/lib/validation/research'

async function target(request: NextRequest, ctx: RouteContext<'/api/admin/research/hypotheses/[id]'>) {
  const actor = (await requireActor(request, ['admin'])) as { role: StaffRole }
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  return { actor, id }
}

export const PATCH = handle(async (request: NextRequest, ctx: RouteContext<'/api/admin/research/hypotheses/[id]'>) => {
  const { actor, id } = await target(request, ctx)
  await updateHypothesis(actor, id, await readJson(request, hypothesisPatchSchema))
  return NextResponse.json({ ok: true })
})

export const DELETE = handle(async (request: NextRequest, ctx: RouteContext<'/api/admin/research/hypotheses/[id]'>) => {
  const { actor, id } = await target(request, ctx)
  await deleteHypothesis(actor, id)
  return new Response(null, { status: 204 })
})
