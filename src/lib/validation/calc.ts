import { z } from 'zod'
import { INTERESTS } from '@/lib/catalog/interests'
import { INDUSTRIES } from '@/lib/calc/calc'

export const COMPARISON_PLACES = ['astana', 'almaty'] as const

/** GET /api/calc?away=astana&industry=it&family=1 — the home place is always the active one. */
export const calcQuerySchema = z.strictObject({
  away: z.enum(COMPARISON_PLACES).default('astana'),
  industry: z.enum(INDUSTRIES).default('all'),
  family: z.enum(['0', '1']).default('0'),
})

const text = (max: number) => z.string().trim().max(max).optional()
const money = z.number().int().min(0).max(10_000_000).optional()

/** A path told by a real employer: role and pay at year 1, 3, 5 with who said it and when. */
export const careerStepSchema = z
  .strictObject({
    year: z.union([z.literal(1), z.literal(3), z.literal(5)]),
    roleRu: z.string().trim().min(2).max(120),
    roleKk: text(120),
    salaryMin: money,
    salaryMax: money,
    source: z.string().trim().min(2).max(200),
    sourceUrl: z.url().max(500).optional(),
    asOf: z.iso.date(),
  })
  .refine((s) => s.salaryMin === undefined || s.salaryMax === undefined || s.salaryMin <= s.salaryMax, { path: ['salaryMax'] })

export const careerPathSchema = z.strictObject({
  titleRu: z.string().trim().min(2).max(120),
  titleKk: text(120),
  industry: z.enum(INDUSTRIES),
  tags: z.array(z.enum(INTERESTS)).max(INTERESTS.length).default([]),
  sourceNote: text(300),
  steps: z
    .array(careerStepSchema)
    .min(1)
    .max(3)
    .refine((steps) => new Set(steps.map((s) => s.year)).size === steps.length, { message: 'duplicate_year' }),
})
export type CareerPathInput = z.infer<typeof careerPathSchema>
