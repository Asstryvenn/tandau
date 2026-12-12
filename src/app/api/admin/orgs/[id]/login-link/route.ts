import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { createOrgLoginLink } from '@/server/repos/org'

/** A 7-day sign-in link for the organization's cabinet. The team sends it to the host after the call. */
export const POST = handle(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const actor = await requireActor(request, ['admin', 'demo'])
  const { id } = await params
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'not_found')
  await readJson(request, z.object({}))
  const token = await createOrgLoginLink(actor, id)
  return NextResponse.json({ ruPath: `/ru/org/login/${token}`, kkPath: `/kk/org/login/${token}` }, { status: 201 })
})
