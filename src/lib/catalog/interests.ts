/** Interest tags a student can pick (1–5). The same tags mark opportunities and career paths. */
export const INTERESTS = ['it', 'engineering', 'medicine', 'education', 'creative', 'business', 'service', 'law'] as const
export type Interest = (typeof INTERESTS)[number]

export const GRADE_BANDS = ['9', '10', '11'] as const
export type GradeBand = (typeof GRADE_BANDS)[number]

/** Baseline of the product metric: real contacts with local work in the last year. 0 = never, 1 = once, 2 = 2–3 times, 3 = 4 or more. */
export const BASELINE_ANSWERS = [0, 1, 2, 3] as const
export type BaselineContacts = (typeof BASELINE_ANSWERS)[number]

export const MAX_INTERESTS = 5
