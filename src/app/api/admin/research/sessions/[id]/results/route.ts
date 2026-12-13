import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { saveTestResult } from '@/server/repos/research'
import { testResultSchema } from '@/lib/validation/research'

export const POST = handle(async (request: NextRequest, ctx: RouteContext<'/api/admin/research/sessions/[id]/results'>) => {
  const actor = (await requireActor(request, ['admin', 'demo'])) as { role: StaffRole }
  const { id } = await ctx.params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  await saveTestResult(actor, id, await readJson(request, testResultSchema))
  return NextResponse.json({ ok: true }, { status: 201 })
})
