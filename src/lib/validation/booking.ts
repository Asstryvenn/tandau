import { z } from 'zod'

/** A nickname is only how the host greets you. No phone numbers smuggled in it. */
const nickname = z
  .string()
  .trim()
  .min(1)
  .max(24)
  .refine((s) => (s.match(/\d/g)?.length ?? 0) < 5)
  .optional()

export const bookingCreateSchema = z.object({
  opportunityId: z.uuid(),
  idempotencyKey: z.uuid(),
  nickname,
  /** Honeypot: a hidden field people never fill. Bots do. */
  website: z.string().max(0).optional(),
})

export const bookingActionSchema = z.object({ action: z.enum(['cancel', 'accept_time']) })

export const complaintSchema = z.object({
  targetType: z.enum(['org', 'opportunity', 'mentor']),
  targetId: z.uuid(),
  reason: z.enum(['unsafe', 'inappropriate', 'fake', 'other']),
  text: z.string().trim().max(1000).optional(),
})
export type ComplaintInput = z.infer<typeof complaintSchema>
