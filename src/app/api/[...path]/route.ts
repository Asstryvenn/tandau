import { errorResponse, handle } from '@/server/http'

/** Any /api address without a route: 404 in the common error format instead of an HTML page. */
const notFound = handle(async () => errorResponse(404, 'not_found'))

export const GET = notFound
export const POST = notFound
export const PUT = notFound
export const PATCH = notFound
export const DELETE = notFound
