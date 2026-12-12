import 'server-only'
import { z } from 'zod'

/** An error that becomes a JSON response: { error: { code, messageKey } }. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    public messageKey: string = `errors.${code}`,
  ) {
    super(code)
  }
}

export function errorResponse(status: number, code: string, messageKey = `errors.${code}`): Response {
  return Response.json({ error: { code, messageKey } }, { status })
}

const MAX_BODY_BYTES = 16 * 1024

/** Reads and validates a JSON body. Rejects bodies over 16 KB. */
export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > MAX_BODY_BYTES) throw new HttpError(413, 'body_too_large')
  let raw: string
  try {
    raw = await request.text()
  } catch {
    throw new HttpError(400, 'invalid_body')
  }
  if (raw.length > MAX_BODY_BYTES) throw new HttpError(413, 'body_too_large')
  let data: unknown
  try {
    data = raw ? JSON.parse(raw) : {}
  } catch {
    throw new HttpError(400, 'invalid_json')
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new HttpError(400, 'validation_failed')
  return parsed.data
}

/** Wraps a route handler: HttpError -> JSON error, anything else -> 500 without details. */
export function handle<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await fn(...args)
    } catch (error) {
      if (error instanceof HttpError) return errorResponse(error.status, error.code, error.messageKey)
      console.error(error)
      return errorResponse(500, 'internal')
    }
  }
}
