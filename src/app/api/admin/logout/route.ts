import { NextResponse } from 'next/server'
import { handle } from '@/server/http'
import { clearStaffCookie } from '@/server/auth'

export const POST = handle(async () => {
  const response = new NextResponse(null, { status: 204 })
  clearStaffCookie(response)
  return response
})
