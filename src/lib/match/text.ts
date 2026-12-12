import type { Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import type { Reason } from './types'

const MONEY = new Set(['want', 'max', 'min', 'avg'])

/** Turns a verdict reason into a sentence: money in tenge, interest ids into their names. */
export function reasonText(reason: Reason, dict: Dictionary): string {
  // Space as thousands separator in both languages (browsers format kk-KZ inconsistently).
  const nf = new Intl.NumberFormat('ru-RU')
  const params: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(reason.params)) {
    if (MONEY.has(k) && typeof v === 'number') params[k] = `${nf.format(v)} ₸`
    else if (k === 'tags' && typeof v === 'string') params[k] = interestNames(v.split(','), dict)
    else params[k] = v
  }
  const table = dict.result.reason as Record<string, string>
  return fill(table[reason.key] ?? reason.key, params)
}

export function interestNames(ids: string[], dict: Dictionary): string {
  const names = dict.interests as Record<string, string>
  return ids.map((id) => names[id] ?? id).join(', ')
}
