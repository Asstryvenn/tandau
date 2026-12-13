import { METHOD_RU, OUTCOME_RU, STATUS_RU, TEST_TASKS } from '@/lib/research'

/** A Markdown table for the README. Pipes are escaped, line breaks become <br>, empty cells a dash. */
export function toMarkdownTable(headers: string[], rows: string[][]): string {
  const cell = (s: string) => (s.trim() === '' ? '—' : s.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>'))
  return [`| ${headers.join(' | ')} |`, `|${headers.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')
}

function years(n: number): string {
  const d = n % 10
  const dd = n % 100
  if (d === 1 && dd !== 11) return `${n} год`
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return `${n} года`
  return `${n} лет`
}

const ddmmyyyy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.')

export function formatSeconds(s: number): string {
  const m = Math.floor(s / 60)
  const r = s % 60
  if (m === 0) return `${r} с`
  return r === 0 ? `${m} мин` : `${m} мин ${r} с`
}

export type InterviewRow = { held_on: string; who: string; method: keyof typeof METHOD_RU; quote: string; product_change: string | null }
export function interviewsTable(rows: InterviewRow[]): string {
  return toMarkdownTable(
    ['№', 'дата', 'кто: возрастная группа и роль', 'как: лично/звонок/чат', 'главное дословно', 'что изменили в продукте'],
    rows.map((r, i) => [String(i + 1), ddmmyyyy(r.held_on), r.who, METHOD_RU[r.method], r.quote, r.product_change ?? '']),
  )
}

export type HypothesisRow = { statement: string; asked_whom: string | null; learned: string | null; status: keyof typeof STATUS_RU; product_change: string | null }
export function hypothesesTable(rows: HypothesisRow[]): string {
  return toMarkdownTable(
    ['№', 'гипотеза', 'кого спрашивали', 'что узнали', 'подтвердилась?', 'что изменили'],
    rows.map((r, i) => [String(i + 1), r.statement, r.asked_whom ?? '', r.learned ?? '', STATUS_RU[r.status], r.product_change ?? '']),
  )
}

export type TestRow = {
  label: string
  age: number | null
  role: string
  task_key: string
  outcome: keyof typeof OUTCOME_RU
  seconds: number
  obstacles: string | null
}
export function testsTable(rows: TestRow[]): string {
  const task = (k: string) => TEST_TASKS.find((t) => t.key === k)?.ru ?? k
  return toMarkdownTable(
    ['№', 'кто: возраст и роль', 'задача', 'справился: да / с подсказкой / нет', 'время', 'что мешало'],
    rows.map((r, i) => [
      String(i + 1),
      `${r.label}: ${r.age === null ? 'возраст не указан' : years(r.age)}, ${r.role}`,
      task(r.task_key),
      OUTCOME_RU[r.outcome],
      formatSeconds(r.seconds),
      r.obstacles ?? '',
    ]),
  )
}
