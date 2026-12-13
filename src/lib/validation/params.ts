import { z } from 'zod'

/** A link secret in the URL (parent card, employer sign-in): randomToken() is 43 base64url characters. */
export const linkTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/)
