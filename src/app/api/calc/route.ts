import { NextResponse, type NextRequest } from 'next/server'
import { handle, HttpError } from '@/server/http'
import { calcQuerySchema } from '@/lib/validation/calc'
import { calcStayOrGo } from '@/lib/calc/calc'
import { loadCalcData } from '@/server/repos/calc'
import { HOME_PLACE } from '@/lib/calc/places'
import { isStaffRequest } from '@/server/auth'

/** Stay or go, in tenge: both sides as ranges with sources. Public, read-only, no personal data. */
export const GET = handle(async (request: NextRequest) => {
  const { lang: langParam, ...query } = Object.fromEntries(request.nextUrl.searchParams)
  const parsed = calcQuerySchema.safeParse(query)
  if (!parsed.success) throw new HttpError(400, 'validation_failed')
  const { away, industry, family } = parsed.data
  const lang = langParam === 'kk' ? 'kk' : 'ru'
  const demo = isStaffRequest(request)
  const [home, there] = await Promise.all([loadCalcData(HOME_PLACE, industry, lang, demo), loadCalcData(away, industry, lang, demo)])
  const result = calcStayOrGo({ home, away: there, livesWithFamily: family === '1' })
  return NextResponse.json({ industry, ...result }, { headers: { 'cache-control': demo ? 'private, no-store' : 'public, max-age=300' } })
})
