import { NextResponse, type NextRequest } from 'next/server'
import { handle, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { resetDemo } from '@/server/repos/admin'
import { z } from 'zod'

/** Deletes every row marked as demo. Real data is never touched. */
export const POST = handle(async (request: NextRequest) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  await readJson(request, z.object({}))
  return NextResponse.json({ deleted: await resetDemo(actor) })
})
