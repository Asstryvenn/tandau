import { z } from 'zod'
import { TASK_KEYS } from '@/lib/research'

const text = (max: number) => z.string().trim().min(1).max(max)
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((s) => (s ? s : null))
// No phone numbers in the log: a respondent is described, not identified.
const noPhone = (s: string) => (s.match(/\d/g)?.length ?? 0) < 7

export const interviewSchema = z.strictObject({
  heldOn: z.iso.date(),
  segment: z.enum(['student', 'parent', 'employer', 'teacher', 'akimat', 'other']),
  who: text(120).refine(noPhone),
  method: z.enum(['in_person', 'call', 'chat']),
  quote: text(2000).refine(noPhone),
  insight: optional(1000),
  productChange: optional(1000),
})
export type InterviewInput = z.infer<typeof interviewSchema>

export const hypothesisSchema = z.strictObject({ statement: text(500) })

export const hypothesisPatchSchema = z.strictObject({
  askedWhom: optional(300),
  learned: optional(1000),
  status: z.enum(['open', 'confirmed', 'refuted', 'unclear']),
  productChange: optional(1000),
})
export type HypothesisPatch = z.infer<typeof hypothesisPatchSchema>

export const testSessionSchema = z.strictObject({
  label: text(20),
  age: z.number().int().min(10).max(99).nullable(),
  role: text(80).refine(noPhone),
  round: z.union([z.literal(1), z.literal(2)]),
  device: optional(80),
})
export type TestSessionInput = z.infer<typeof testSessionSchema>

export const testResultSchema = z.strictObject({
  taskKey: z.enum(TASK_KEYS),
  outcome: z.enum(['yes', 'hint', 'no']),
  seconds: z.number().int().min(0).max(3600),
  obstacles: optional(1000),
})
export type TestResultInput = z.infer<typeof testResultSchema>

export const susSchema = z.strictObject({ answers: z.array(z.number().int().min(1).max(5)).length(10) })
