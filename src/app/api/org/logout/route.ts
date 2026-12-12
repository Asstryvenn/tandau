import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { handle, readJson } from '@/server/http'
import { clearOrgCookie } from '@/server/auth'

export const POST = handle(async (request: NextRequest) => {
  await readJson(request, z.object({}))
  const response = NextResponse.json({ ok: true })
  clearOrgCookie(response)
  return response
})
