import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { createInterview } from '@/server/repos/research'
import { interviewSchema } from '@/lib/validation/research'

/** Only the team writes interviews: the jury's demo role cannot add evidence. */
export const POST = handle(async (request: NextRequest) => {
  const actor = (await requireActor(request, ['admin'])) as { role: StaffRole }
  return NextResponse.json(await createInterview(actor, await readJson(request, interviewSchema)), { status: 201 })
})
