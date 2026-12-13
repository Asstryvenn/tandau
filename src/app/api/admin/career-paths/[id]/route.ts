import { type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { deleteCareerPath } from '@/server/repos/calc'

export const DELETE = handle(async (request: NextRequest, ctx: RouteContext<'/api/admin/career-paths/[id]'>) => {
  const actor = (await requireActor(request, ['admin', 'demo'])) as { role: StaffRole }
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  await deleteCareerPath(actor, id)
  return new Response(null, { status: 204 })
})
