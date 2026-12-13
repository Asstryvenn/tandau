import { NextResponse, type NextRequest } from 'next/server'
import { handle } from '@/server/http'
import { loadPlaceMetrics } from '@/server/repos/metrics'

/** Public numbers for /report: counts only, nothing about any one student. */
export const GET = handle(async (request: NextRequest) => {
  // Reading request.url keeps this handler at request time.
  void new URL(request.url)
  return NextResponse.json(await loadPlaceMetrics('temirtau'))
})
