import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { randomUUID } from 'node:crypto'
import { POST as createSession } from '@/app/api/sessions/route'
import { POST as book } from '@/app/api/bookings/route'
import { POST as webhook } from '@/app/api/telegram/webhook/route'
import { DELETE as orgUnlink, POST as orgLink } from '@/app/api/org/telegram/route'
import { orgToken } from '@/server/auth'
import { db } from '@/server/db'
import { notify } from '@/server/telegram'
import { resetDb } from '../helpers/db'
import { makeOpportunity, makeOrg } from '../helpers/factories'

const B = 'http://localhost/api'
const SECRET = 'webhook-secret-for-tests'
let ip = 0
let updateId = 1000
function req(url: string, init: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  const headers = new Headers({ 'content-type': 'application/json', 'x-forwarded-for': `203.0.113.${++ip % 250}`, ...init.headers })
  if (init.cookie) headers.set('cookie', init.cookie)
  return new NextRequest(url, { method: init.method ?? 'POST', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) })
}
const asOrg = (orgId: string) => `tandau_org=${orgToken(orgId)}`
const hook = (update: object, secret = SECRET) =>
  webhook(req(`${B}/telegram/webhook`, { body: update, headers: { 'x-telegram-bot-api-secret-token': secret } }))
const message = (chatId: number, text: string, extra: object = {}) => ({
  update_id: ++updateId,
  message: { chat: { id: chatId, type: 'private' }, text, from: { language_code: 'ru' }, ...extra },
})
const button = (chatId: number, data: string) => ({
  update_id: ++updateId,
  callback_query: { id: `cb${updateId}`, data, message: { message_id: 7, chat: { id: chatId, type: 'private' }, text: 'Новая запись' } },
})

type Call = { method: string; body: Record<string, unknown> }
let calls: Call[] = []
function stubTelegram(fail = false) {
  calls = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const method = String(url).split('/').pop()!
    calls.push({ method, body: JSON.parse(String(init.body)) })
    if (fail) throw new Error('network down')
    return Response.json({ ok: true, result: method === 'getWebhookInfo' ? { url: '' } : true })
  })
}
const sent = (method = 'sendMessage') => calls.filter((c) => c.method === method)

async function student(): Promise<string> {
  const res = await createSession(req(`${B}/sessions`, { body: { lang: 'ru', gradeBand: '10', interests: ['it'], baselineContacts: 0 } }))
  return res.headers.get('set-cookie')!.match(/tandau_sid=[^;]+/)![0]
}
async function linkChat(orgId: string, chatId: number, lang: 'kk' | 'ru' = 'ru') {
  const res = await orgLink(req(`${B}/org/telegram`, { body: { lang }, cookie: asOrg(orgId) }))
  const { url } = await res.json()
  await hook(message(chatId, `/start ${new URL(url).searchParams.get('start')}`))
}
async function bookedAt(orgId: string) {
  const cookie = await student()
  const opp = await makeOpportunity({ orgId, startsAt: new Date(Date.now() + 3 * 86400_000) })
  const res = await book(req(`${B}/bookings`, { body: { opportunityId: opp, idempotencyKey: randomUUID(), nickname: 'Дана', answerText: 'Мой ответ на задание' }, cookie }))
  const { bookingId } = (await res.json()) as { bookingId: string }
  // Outside a request, after() is unavailable and the route sends right away: let that finish first.
  await new Promise((r) => setTimeout(r, 100))
  return bookingId
}

describe('Telegram bot', () => {
  beforeEach(async () => {
    await resetDb()
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123:test-token')
    vi.stubEnv('TELEGRAM_BOT_USERNAME', 'tandau_test_bot')
    vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', SECRET)
    stubTelegram()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('refuses a webhook call without the right secret header', async () => {
    expect((await hook(message(1, '/start'), 'wrong')).status).toBe(401)
    expect((await webhook(req(`${B}/telegram/webhook`, { body: message(1, '/start') }))).status).toBe(401)
    vi.stubEnv('TELEGRAM_WEBHOOK_SECRET', '')
    expect((await hook(message(1, '/start'), '')).status).toBe(401)
    expect(calls).toHaveLength(0)
  })

  it('a malformed update is acknowledged once and ignored, not retried by Telegram as a 500', async () => {
    for (const bad of [
      { update_id: ++updateId, message: { text: '/stop' } },
      { update_id: ++updateId, message: { chat: { id: 'x', type: 'private' }, text: '/stop' } },
      { update_id: ++updateId, callback_query: { data: 'bk:confirm:x' } },
    ]) {
      const res = await hook(bad)
      expect(res.status, JSON.stringify(bad)).toBe(200)
    }
    expect(calls).toHaveLength(0)
  })

  it('the cabinet link ties the chat to the organization once; the bot answers in the cabinet language', async () => {
    const org = await makeOrg({ name: 'Аптека №1' })
    const res = await orgLink(req(`${B}/org/telegram`, { body: { lang: 'kk' }, cookie: asOrg(org) }))
    expect(res.status).toBe(201)
    const { url } = await res.json()
    expect(url).toMatch(/^https:\/\/t\.me\/tandau_test_bot\?start=[A-Za-z0-9_-]{32}$/)
    const code = new URL(url).searchParams.get('start')!
    const [{ stored }] = await db()`select code <> ${code} as stored from telegram_links`
    expect(stored).toBe(true) // only the HMAC is kept

    expect((await hook(message(555, `/start ${code}`))).status).toBe(200)
    const [o] = await db()`select telegram_chat_id::float8 as chat, telegram_lang as lang from orgs where id = ${org}`
    expect(o).toEqual({ chat: 555, lang: 'kk' })
    expect(sent()[0]!.body.text).toContain('Аптека №1')
    expect(sent()[0]!.body.text).toContain('кабинетіне қосылды')

    await hook(message(777, `/start ${code}`))
    expect(sent()[1]!.body.text).toContain('устарела')
    const [after] = await db()`select telegram_chat_id::float8 as chat from orgs where id = ${org}`
    expect(after!.chat).toBe(555)
  })

  it('a group chat cannot be linked; an unknown code explains what to do', async () => {
    const org = await makeOrg()
    const { url } = await (await orgLink(req(`${B}/org/telegram`, { body: { lang: 'ru' }, cookie: asOrg(org) }))).json()
    const code = new URL(url).searchParams.get('start')!
    await hook({ update_id: ++updateId, message: { chat: { id: -100, type: 'group' }, text: `/start ${code}` } })
    expect(sent()[0]!.body.text).toContain('личном чате')
    await hook(message(9, '/start not-a-real-code-1234567890'))
    expect(sent()[1]!.body.text).toContain('устарела')
    const [o] = await db()`select telegram_chat_id from orgs where id = ${org}`
    expect(o!.telegram_chat_id).toBeNull()
  })

  it('the same update_id is handled once', async () => {
    const update = message(42, '/start')
    expect((await (await hook(update)).json()).duplicate).toBeUndefined()
    expect((await (await hook(update)).json()).duplicate).toBe(true)
    expect(sent()).toHaveLength(1)
  })

  it('if handling fails, Telegram can retry the same update', async () => {
    const update = message(43, '/start')
    stubTelegram(true)
    expect((await hook(update)).status).toBe(500)
    stubTelegram()
    expect((await hook(update)).status).toBe(200)
    expect(sent()).toHaveLength(1)
  })

  it('a new booking reaches the linked chat with buttons, without the answer text', async () => {
    const org = await makeOrg()
    await linkChat(org, 600)
    const bookingId = await bookedAt(org)
    stubTelegram()
    expect(await notify({ type: 'booking_created', bookingId }, 'https://tandau.example')).toEqual({ sent: true })
    const msg = sent()[0]!.body
    expect(msg.chat_id).toBe(600)
    expect(msg.text).toContain('Новая запись')
    expect(msg.text).toContain('Дана, 10 класс')
    expect(msg.text).not.toContain('Мой ответ')
    const keyboard = (msg.reply_markup as { inline_keyboard: { callback_data?: string; url?: string }[][] }).inline_keyboard
    expect(keyboard[0]!.map((b) => b.callback_data)).toEqual([`bk:confirm:${bookingId}`, `bk:decline:${bookingId}`])
    expect(keyboard[1]![0]!.url).toBe('https://tandau.example/ru/org')
  })

  it('without a bot token the booking still works and notify says why it skipped', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '')
    const org = await makeOrg()
    const bookingId = await bookedAt(org)
    expect(bookingId).toMatch(/^[0-9a-f-]{36}$/)
    expect(await notify({ type: 'booking_created', bookingId })).toEqual({ sent: false, skipped: 'no_token' })
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '123:test-token')
    expect(await notify({ type: 'booking_created', bookingId })).toEqual({ sent: false, skipped: 'no_chat' })
  })

  it('"Confirm" from the linked chat confirms; the same button from another chat changes nothing', async () => {
    const org = await makeOrg()
    const other = await makeOrg({ name: 'Другая' })
    await linkChat(org, 700)
    await linkChat(other, 800)
    const bookingId = await bookedAt(org)
    stubTelegram()

    await hook(button(800, `bk:confirm:${bookingId}`))
    const [still] = await db()`select status::text from bookings where id = ${bookingId}`
    expect(still!.status).toBe('requested')
    expect(sent('answerCallbackQuery')[0]!.body.show_alert).toBe(true)

    await hook(button(700, `bk:confirm:${bookingId}`))
    const [now] = await db()`select status::text from bookings where id = ${bookingId}`
    expect(now!.status).toBe('confirmed')
    expect(sent('editMessageText')[0]!.body.text).toContain('Подтверждено')

    await hook(button(700, `bk:decline:${bookingId}`))
    expect(sent('answerCallbackQuery').at(-1)!.body.text).toContain('уже обработана')
    const [final] = await db()`select status::text from bookings where id = ${bookingId}`
    expect(final!.status).toBe('confirmed')
  })

  it('a blocked organization: buttons stop working and the link cannot be used', async () => {
    const org = await makeOrg()
    await linkChat(org, 900)
    const bookingId = await bookedAt(org)
    await db()`update orgs set verified_status = 'blocked' where id = ${org}`
    stubTelegram()
    await hook(button(900, `bk:confirm:${bookingId}`))
    const [b] = await db()`select status::text from bookings where id = ${bookingId}`
    expect(b!.status).toBe('requested')
    expect(await notify({ type: 'booking_created', bookingId })).toEqual({ sent: false, skipped: 'no_chat' })
  })

  it('/stop and the cabinet button both unlink', async () => {
    const org = await makeOrg()
    await linkChat(org, 1000)
    await hook(message(1000, '/stop'))
    expect(sent().at(-1)!.body.text).toContain('Уведомления выключены')
    const [a] = await db()`select telegram_chat_id from orgs where id = ${org}`
    expect(a!.telegram_chat_id).toBeNull()

    await linkChat(org, 1000)
    expect((await orgUnlink(req(`${B}/org/telegram`, { method: 'DELETE', body: {}, cookie: asOrg(org) }))).status).toBe(200)
    const [b] = await db()`select telegram_chat_id from orgs where id = ${org}`
    expect(b!.telegram_chat_id).toBeNull()
  })

  it('without a configured bot the cabinet gets 503, not a fake link', async () => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', '')
    const org = await makeOrg()
    const res = await orgLink(req(`${B}/org/telegram`, { body: { lang: 'ru' }, cookie: asOrg(org) }))
    expect(res.status).toBe(503)
    expect((await res.json()).error.code).toBe('bot_not_configured')
    expect(await db()`select 1 from telegram_links`).toHaveLength(0)
  })
})
