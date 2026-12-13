import { NextResponse, type NextRequest } from 'next/server'
import { handle } from '@/server/http'
import { listOpenOpportunities } from '@/server/repos/opportunities'

/** Open invitations in Temirtau (public data: no student information). */
export const GET = handle(async (request: NextRequest) => {
  // Reading request.url keeps this handler at request time (Next 16 cache components).
  const lang = new URL(request.url).searchParams.get('lang') === 'kk' ? 'kk' : 'ru'
  return NextResponse.json({ opportunities: await listOpenOpportunities('temirtau', lang) })
})
