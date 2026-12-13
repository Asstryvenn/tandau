import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, HttpError, readJson } from '@/server/http'
import { requireActor } from '@/server/auth'
import { botConfigured, tg } from '@/server/telegram'

type WebhookInfo = { url: string; pending_update_count: number; last_error_date?: number; last_error_message?: string }

function requireBot() {
  if (!botConfigured() || !process.env.TELEGRAM_WEBHOOK_SECRET) throw new HttpError(503, 'bot_not_configured')
}

/** Where Telegram currently sends updates, and the last delivery error if any. Team admin only. */
export const GET = handle(async (request: NextRequest) => {
  await requireActor(request, ['admin'])
  requireBot()
  const info = await tg<WebhookInfo>('getWebhookInfo', {})
  return NextResponse.json({
    url: info?.url ?? '',
    pending: info?.pending_update_count ?? 0,
    lastError: info?.last_error_message ?? null,
  })
})

/** Points the bot at this deployment's /api/telegram/webhook with the shared secret. Team admin only. */
export const POST = handle(async (request: NextRequest) => {
  await requireActor(request, ['admin'])
  await readJson(request, z.object({}))
  requireBot()
  const url = `${new URL(request.url).origin}/api/telegram/webhook`
  if (!url.startsWith('https://')) throw new HttpError(400, 'https_required')
  await tg('setWebhook', {
    url,
    secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: true,
  })
  await tg('setMyCommands', { commands: [{ command: 'stop', description: 'Отключить уведомления / Хабарламаларды өшіру' }] })
  return NextResponse.json({ url })
})
