import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { getOrgCabinet } from '@/server/repos/org'
import { createTelegramLink, unlinkTelegramOrg } from '@/server/repos/telegram'
import { botConfigured, botUsername } from '@/server/telegram'

async function cabinet(request: NextRequest) {
  const actor = await requireActor(request, ['org'])
  if (actor.role !== 'org' || !(await getOrgCabinet(actor.orgId))) throw new HttpError(403, 'forbidden')
  return actor.orgId
}

/** A one-hour t.me link that ties the host's chat to this organization. 503 when no bot is set up here. */
export const POST = handle(async (request: NextRequest) => {
  const orgId = await cabinet(request)
  const { lang } = await readJson(request, z.object({ lang: z.enum(['kk', 'ru']) }))
  if (!botConfigured()) throw new HttpError(503, 'bot_not_configured')
  const code = await createTelegramLink(orgId, lang)
  return NextResponse.json({ url: `https://t.me/${botUsername()}?start=${code}` }, { status: 201 })
})

export const DELETE = handle(async (request: NextRequest) => {
  await unlinkTelegramOrg(await cabinet(request))
  return NextResponse.json({ ok: true })
})
