import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { createTestSession } from '@/server/repos/research'
import { testSessionSchema } from '@/lib/validation/research'

/** The jury may try testing mode too: their sessions are test data. */
export const POST = handle(async (request: NextRequest) => {
  const actor = (await requireActor(request, ['admin', 'demo'])) as { role: StaffRole }
  return NextResponse.json(await createTestSession(actor, await readJson(request, testSessionSchema)), { status: 201 })
})
