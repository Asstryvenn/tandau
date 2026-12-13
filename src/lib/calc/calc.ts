import type { SourceRef } from '@/lib/match/types'

/** Industries with an official wage figure (BNS). One list for the database check, the API and the UI. */
export const INDUSTRIES = ['all', 'industry', 'construction', 'trade', 'transport', 'hospitality', 'it', 'education', 'health', 'arts'] as const
export type Industry = (typeof INDUSTRIES)[number]

/** Which industry fits a student's interest best (for the default choice in the calculator). */
export const INTEREST_INDUSTRY: Record<string, Industry> = {
  it: 'it',
  engineering: 'industry',
  medicine: 'health',
  education: 'education',
  creative: 'arts',
  business: 'trade',
  service: 'hospitality',
  law: 'all',
}

export const COST_ITEMS = ['rent_1room', 'food', 'transport'] as const
export type CostItem = (typeof COST_ITEMS)[number]

/** Assumptions behind the cost lines; shown on the page next to the numbers. */
export const ASSUMPTIONS = { areaM2: { min: 30, max: 40 }, tripsPerMonth: { min: 44, max: 60 }, foodShareOfMinimum: 0.55 } as const

export type Range = { min: number; max: number }
export type CostLine = Range & { source: SourceRef; basis: string | null; isDemo: boolean }
export type WageFigure = { amount: number; period: string; source: SourceRef; geo: 'city' | 'region' | 'country' }
/** A starting salary told by a real employer (career step of year 1), entered by the team. */
export type StartSalary = Range & { role: string; source: SourceRef }

export type PlaceCalcData = {
  placeId: string
  costs: Record<CostItem, CostLine | null>
  median: WageFigure | null
  start: StartSalary | null
}

export type Side = {
  placeId: string
  /** Median wage in the industry: half of the workers earn less. Gross, before taxes. */
  income: Range | null
  /** Starting salary from a real employer, when the team has it. */
  start: Range | null
  costs: Range | null
  leftover: Range | null
  leftoverBasis: 'start' | 'median' | null
  rentSkipped: boolean
  missing: (CostItem | 'income')[]
  hasDemo: boolean
  sources: SourceRef[]
}

export function sumRanges(parts: (Range | null)[]): Range | null {
  if (parts.some((p) => p === null)) return null
  return (parts as Range[]).reduce((a, b) => ({ min: a.min + b.min, max: a.max + b.max }), { min: 0, max: 0 })
}

/** Worst case: least income, most costs; best case: most income, least costs. */
export function subtract(income: Range, costs: Range): Range {
  return { min: income.min - costs.max, max: income.max - costs.min }
}

function side(data: PlaceCalcData, skipRent: boolean): Side {
  const items = COST_ITEMS.filter((i) => !(skipRent && i === 'rent_1room'))
  const lines = items.map((i) => data.costs[i])
  const missing: Side['missing'] = items.filter((i) => data.costs[i] === null)
  const income = data.median ? { min: data.median.amount, max: data.median.amount } : null
  if (!income) missing.push('income')
  const start = data.start ? { min: data.start.min, max: data.start.max } : null
  const costs = sumRanges(lines)
  const base = start ?? income
  const sources = [...lines.flatMap((l) => (l ? [l.source] : [])), ...(data.median ? [data.median.source] : []), ...(data.start ? [data.start.source] : [])]
  return {
    placeId: data.placeId,
    income,
    start,
    costs,
    leftover: base && costs ? subtract(base, costs) : null,
    leftoverBasis: base ? (start ? 'start' : 'median') : null,
    rentSkipped: skipRent,
    missing,
    hasDemo: lines.some((l) => l?.isDemo),
    sources,
  }
}

/**
 * Both sides with the same rules, so neither is favoured. Ranges, never one number;
 * a missing figure stays null ("нет данных") instead of turning into 0.
 */
export function calcStayOrGo({ home, away, livesWithFamily }: { home: PlaceCalcData; away: PlaceCalcData; livesWithFamily: boolean }): { home: Side; away: Side } {
  return { home: side(home, livesWithFamily), away: side(away, false) }
}
