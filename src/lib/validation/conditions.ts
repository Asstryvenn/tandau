import { z } from 'zod'
import { CONDITION_IDS, SALARY_STEPS } from '@/lib/match/types'

const importance = z.union([z.literal(1), z.literal(2), z.literal(3)])

/** The student's chosen conditions: 1 to 7, each once; only salary takes a parameter. */
export const conditionsSchema = z.object({
  conditions: z
    .array(
      z.object({
        id: z.enum(CONDITION_IDS),
        importance,
        param: z.number().int().refine((n) => (SALARY_STEPS as readonly number[]).includes(n)).optional(),
      }),
    )
    .min(1)
    .max(CONDITION_IDS.length)
    .refine((list) => new Set(list.map((c) => c.id)).size === list.length)
    .refine((list) => list.every((c) => c.param === undefined || c.id === 'salary_from')),
})
export type ConditionsInput = z.infer<typeof conditionsSchema>
