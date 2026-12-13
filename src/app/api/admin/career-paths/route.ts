import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { careerPathSchema } from '@/lib/validation/calc'
import { createCareerPath } from '@/server/repos/calc'

/** A career path told by a real employer. The demo role creates test rows only. */
export const POST = handle(async (request: NextRequest) => {
  const actor = (await requireActor(request, ['admin', 'demo'])) as { role: StaffRole }
  const input = await readJson(request, careerPathSchema)
  return NextResponse.json(await createCareerPath(actor, input), { status: 201 })
})
