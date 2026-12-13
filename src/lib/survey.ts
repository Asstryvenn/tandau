import { z } from 'zod'

/**
 * Anonymous mini-survey for students (key v1). Only closed answers: no free text, so no names or phones can get in.
 * Questions check the team's hypotheses: whom a student knows, what stops them, whether a day at work appeals.
 */
export const SURVEY_KEY = 'v1'

export const SURVEY_OPTIONS = {
  ageBand: ['12-13', '14-15', '16-17', '18+'],
  plan5: ['here', 'kz_city', 'abroad', 'unknown'],
  contacts: ['0', '1', '2-3', '4+'],
  employers: ['0', '1-2', '3-5', '6+'],
  reasons: ['salary', 'study', 'ecology', 'no_work', 'friends', 'family', 'other'],
  tryDay: ['yes', 'maybe', 'no'],
  barrier: ['awkward', 'dont_know_who', 'no_time', 'parents', 'not_interested', 'other'],
} as const

export const surveySchema = z.strictObject({
  ageBand: z.enum(SURVEY_OPTIONS.ageBand),
  plan5: z.enum(SURVEY_OPTIONS.plan5),
  contacts: z.enum(SURVEY_OPTIONS.contacts),
  employers: z.enum(SURVEY_OPTIONS.employers),
  reasons: z
    .array(z.enum(SURVEY_OPTIONS.reasons))
    .min(1)
    .max(2)
    .refine((a) => new Set(a).size === a.length),
  tryDay: z.enum(SURVEY_OPTIONS.tryDay),
  barrier: z.enum(SURVEY_OPTIONS.barrier),
})
export type SurveyAnswer = z.infer<typeof surveySchema>

type Counts<K extends string> = Record<K, number>
const zero = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Counts<K>

export function summarizeSurvey(answers: SurveyAnswer[]) {
  const s = {
    n: answers.length,
    ageBand: zero(SURVEY_OPTIONS.ageBand),
    plan5: zero(SURVEY_OPTIONS.plan5),
    contacts: zero(SURVEY_OPTIONS.contacts),
    employers: { ...zero(SURVEY_OPTIONS.employers), none: 0 },
    reasons: zero(SURVEY_OPTIONS.reasons),
    tryDay: { ...zero(SURVEY_OPTIONS.tryDay), yesOrMaybe: 0 },
    barrier: zero(SURVEY_OPTIONS.barrier),
  }
  for (const a of answers) {
    s.ageBand[a.ageBand]++
    s.plan5[a.plan5]++
    s.contacts[a.contacts]++
    s.employers[a.employers]++
    for (const r of a.reasons) s.reasons[r]++
    s.tryDay[a.tryDay]++
    s.barrier[a.barrier]++
  }
  s.employers.none = s.employers['0']
  s.tryDay.yesOrMaybe = s.tryDay.yes + s.tryDay.maybe
  return s
}
export type SurveySummary = ReturnType<typeof summarizeSurvey>

/** Russian labels for the README export (the page itself takes its texts from the dictionaries). */
export const SURVEY_RU = {
  plan5: { here: 'в Темиртау', kz_city: 'в другом городе Казахстана', abroad: 'за границей', unknown: 'пока не знаю' },
  barrier: {
    awkward: 'неловко самому написать или позвонить незнакомому взрослому',
    dont_know_who: 'не знаю, к кому обратиться',
    no_time: 'нет времени',
    parents: 'родители будут против',
    not_interested: 'не интересно',
    other: 'другое',
  },
} as const

const pct = (k: number, n: number) => `${Math.round((k / n) * 100)}%`

export function surveySummaryMarkdown(s: SurveySummary, method: string): string {
  const lines = ['**Анонимный опрос школьников Темиртау (`/survey`)**', '', `- Размер выборки: ${s.n}`, `- Способ набора: ${method}`]
  if (s.n === 0) {
    lines.push('- Главный результат: Ответов пока нет.', '- Ограничения: выводов нет — данных нет.')
    return lines.join('\n')
  }
  const [topBarrier, topCount] = Object.entries(s.barrier).sort((a, b) => b[1] - a[1])[0] as [keyof typeof SURVEY_RU.barrier, number]
  const [topPlan, planCount] = Object.entries(s.plan5).sort((a, b) => b[1] - a[1])[0] as [keyof typeof SURVEY_RU.plan5, number]
  lines.push(
    `- Главный результат: ${s.tryDay.yesOrMaybe} из ${s.n} (${pct(s.tryDay.yesOrMaybe, s.n)}) хотели бы сходить на день к местному работодателю («да» или «может быть»); ` +
      `${s.employers.none} из ${s.n} (${pct(s.employers.none, s.n)}) не могут назвать ни одного работодателя Темиртау, кроме комбината; ` +
      `чаще всего мешает: «${SURVEY_RU.barrier[topBarrier]}» (${topCount} из ${s.n}); через 5 лет чаще всего видят себя ${SURVEY_RU.plan5[topPlan]} (${planCount} из ${s.n}).`,
    `- Ограничения: выборка не случайная — отвечали те, кто получил ссылку или QR-код; ответы анонимные, повтор с одного телефона ограничен, но не исключён; возраст и ответы — со слов респондентов.` +
      (s.n < 30 ? ' Меньше 30 ответов: это направление, а не доля по городу.' : ''),
  )
  return lines.join('\n')
}
