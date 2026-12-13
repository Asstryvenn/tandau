import { z } from 'zod'

/**
 * A nickname is only how the host greets you (optional, up to 24 characters).
 * Five or more digits would let a phone number in, so they are refused (decision 44).
 * The same rule for onboarding and booking.
 */
export const nicknameSchema = z
  .string()
  .trim()
  .min(1)
  .max(24)
  .refine((s) => (s.match(/\d/g)?.length ?? 0) < 5)
