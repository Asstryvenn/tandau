import 'server-only'
import { createHmac, randomBytes, randomInt } from 'node:crypto'

/** 32 random bytes, URL-safe: the secret kept in the student's cookie. */
export function randomToken(): string {
  return randomBytes(32).toString('base64url')
}

function secret(): string {
  const value = process.env.SESSION_SECRET
  if (!value || value.length < 16) throw new Error('SESSION_SECRET is missing or shorter than 16 characters')
  return value
}

/**
 * HMAC-SHA256 with SESSION_SECRET. The database keeps only this hash, so a
 * leaked table cannot be turned back into working cookies or recovery codes.
 */
export function hashSecret(value: string): string {
  return createHmac('sha256', secret()).update(value).digest('hex')
}

/**
 * Short one-way hash of an IP for rate limits; the IP itself is never stored. Keyed (HMAC), so
 * the 2^32 IPv4 addresses cannot simply be tried one by one; without IP_HASH_SALT the key is SESSION_SECRET.
 */
export function hashIp(ip: string): string {
  const key = process.env.IP_HASH_SALT || secret()
  return createHmac('sha256', `ip:${key}`).update(ip).digest('hex').slice(0, 32)
}

// No 0/O and 1/I: the code is read from a screenshot or a notebook and typed by hand.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Recovery code like "K7QX-M2PA": 32^8 ≈ 10^12 combinations, guessing is rate limited. */
export function newRecoveryCode(): string {
  let code = ''
  for (let i = 0; i < 8; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

/** "k7qx m2pa", "K7QX-M2PA" -> "K7QXM2PA"; null if it cannot be a code. */
export function normalizeRecoveryCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '')
  if (code.length !== 8) return null
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null
  return code
}
