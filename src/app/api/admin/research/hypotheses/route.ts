import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { createHypothesis } from '@/server/repos/research'
import { hypothesisSchema } from '@/lib/validation/research'

export const POST = handle(async (request: NextRequest) => {
  const actor = (await requireActor(request, ['admin'])) as { role: StaffRole }
  const { statement } = await readJson(request, hypothesisSchema)
  return NextResponse.json(await createHypothesis(actor, statement), { status: 201 })
})
