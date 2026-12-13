import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { sameText } from '@/server/auth'
import { handleUpdate, telegramUpdateSchema } from '@/server/telegram'
import { claimUpdate, releaseUpdate } from '@/server/repos/telegram'

const envelope = z.looseObject({ update_id: z.number().int() })

/**
 * Telegram calls this with the secret set in setWebhook. Anyone else gets 401.
 * The same update_id is handled once; if handling fails, it is released so Telegram's retry can run it.
 */
export const POST = handle(async (request: NextRequest) => {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET
  const given = request.headers.get('x-telegram-bot-api-secret-token') ?? ''
  if (!secret || !sameText(given, secret)) throw new HttpError(401, 'unauthorized')
  const raw = await readJson(request, envelope)
  // An update we cannot read is acknowledged and dropped: a 500 would make Telegram resend it for hours.
  const parsed = telegramUpdateSchema.safeParse(raw)
  if (!parsed.success) return NextResponse.json({ ok: true, ignored: true })
  const update = parsed.data
  if (!(await claimUpdate(update.update_id))) return NextResponse.json({ ok: true, duplicate: true })
  try {
    await handleUpdate(update, new URL(request.url).origin)
  } catch (error) {
    await releaseUpdate(update.update_id)
    throw error
  }
  return NextResponse.json({ ok: true })
})
