import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError } from '@/server/http'
import { clientKey, rateLimit } from '@/server/rate-limit'
import { getParentView } from '@/server/repos/bookings'

/** The parent card by its link. 404 unknown link, 410 expired. */
export const GET = handle(async (request: NextRequest, { params }: { params: Promise<{ token: string }> }) => {
  if (!(await rateLimit(`parent:${clientKey(request)}`, 60, 900))) throw new HttpError(429, 'rate_limited')
  const { token } = await params
  const lang = request.nextUrl.searchParams.get('lang') === 'kk' ? 'kk' : 'ru'
  const view = await getParentView(token, lang)
  if (view === null) throw new HttpError(404, 'not_found')
  if (view === 'expired') throw new HttpError(410, 'link_expired')
  const { timePreference: _timePreference, ...booking } = view
  return NextResponse.json({ booking })
})
