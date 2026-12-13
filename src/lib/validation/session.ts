import { z } from 'zod'
import { BASELINE_ANSWERS, GRADE_BANDS, INTERESTS, MAX_INTERESTS } from '@/lib/catalog/interests'
import { nicknameSchema } from '@/lib/validation/nickname'

/**
 * What a student tells us. Unknown fields are dropped by zod, so nothing
 * personal (name, phone, school) can get into the database through this API.
 */
export const sessionInputSchema = z.object({
  lang: z.enum(['kk', 'ru']),
  gradeBand: z.enum(GRADE_BANDS),
  interests: z
    .array(z.enum(INTERESTS))
    .min(1)
    .max(MAX_INTERESTS)
    .refine((list) => new Set(list).size === list.length),
  baselineContacts: z.union(BASELINE_ANSWERS.map((n) => z.literal(n)) as [z.ZodLiteral<0>, z.ZodLiteral<1>, z.ZodLiteral<2>, z.ZodLiteral<3>]),
  nickname: nicknameSchema.optional(),
})
export type SessionInput = z.infer<typeof sessionInputSchema>

/** People type codes by hand: accept any case, spaces or a dash. */
export const restoreSchema = z.object({ code: z.string().min(8).max(20) })
