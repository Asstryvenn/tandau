import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { addPlanHypotheses } from '@/server/repos/research'

/** Adds the starting hypotheses written in docs/PLAN.md (status «ещё проверяем»); skips those already there. */
export const POST = handle(async (request: NextRequest) => {
  const actor = (await requireActor(request, ['admin'])) as { role: StaffRole }
  await readJson(request, z.object({}))
  return NextResponse.json(await addPlanHypotheses(actor), { status: 201 })
})
