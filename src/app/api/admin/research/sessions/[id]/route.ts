import { type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { deleteTestSession } from '@/server/repos/research'

export const DELETE = handle(async (request: NextRequest, ctx: RouteContext<'/api/admin/research/sessions/[id]'>) => {
  const actor = (await requireActor(request, ['admin', 'demo'])) as { role: StaffRole }
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  await deleteTestSession(actor, id)
  return new Response(null, { status: 204 })
})
