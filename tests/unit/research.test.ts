import { describe, expect, it } from 'vitest'
import { susScore, SUS_ITEMS } from '@/lib/sus'
import { formatSeconds, hypothesesTable, interviewsTable, testsTable, toMarkdownTable } from '@/lib/export/markdown'
import { summarizeSurvey, surveySchema, surveySummaryMarkdown, type SurveyAnswer } from '@/lib/survey'

describe('susScore', () => {
  it('scores the best and the middle answers', () => {
    expect(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100)
    expect(susScore(Array(10).fill(3))).toBe(50)
    expect(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0)
  })
  it('refuses anything but ten answers from 1 to 5', () => {
    expect(() => susScore(Array(9).fill(3))).toThrow()
    expect(() => susScore([...Array(9).fill(3), 6])).toThrow()
    expect(() => susScore([...Array(9).fill(3), 2.5])).toThrow()
  })
  it('has ten statements in both languages', () => {
    expect(SUS_ITEMS).toHaveLength(10)
    for (const s of SUS_ITEMS) expect(s.ru && s.kk).toBeTruthy()
  })
})

describe('markdown export', () => {
  it('escapes pipes and line breaks', () => {
    expect(toMarkdownTable(['a', 'b'], [['x|y', 'one\ntwo']])).toBe('| a | b |\n|---|---|\n| x\\|y | one<br>two |')
  })
  it('interviews table starts with the README header', () => {
    const md = interviewsTable([
      { held_on: '2026-12-13', who: 'школьница 10 класса', method: 'call', quote: '«Никого не знаю»', product_change: null },
    ])
    expect(md.startsWith('| № | дата | кто: возрастная группа и роль | как: лично/звонок/чат | главное дословно | что изменили в продукте |')).toBe(true)
    expect(md).toContain('| 1 | 13.12.2026 | школьница 10 класса | звонок | «Никого не знаю» | — |')
  })
  it('hypotheses table starts with the README header', () => {
    const md = hypothesesTable([{ statement: 'H', asked_whom: null, learned: null, status: 'refuted', product_change: 'убрали' }])
    expect(md.startsWith('| № | гипотеза | кого спрашивали | что узнали | подтвердилась? | что изменили |')).toBe(true)
    expect(md).toContain('| 1 | H | — | — | нет, опровергнута | убрали |')
  })
  it('tests table starts with the README header', () => {
    const md = testsTable([{ label: 'Р1', age: 15, role: 'ученик 9 класса', task_key: 'book', outcome: 'hint', seconds: 85, obstacles: 'не нашёл кнопку' }])
    expect(md.startsWith('| № | кто: возраст и роль | задача | справился: да / с подсказкой / нет | время | что мешало |')).toBe(true)
    expect(md).toContain('| 1 | Р1: 15 лет, ученик 9 класса |')
    expect(md).toContain('| с подсказкой | 1 мин 25 с | не нашёл кнопку |')
  })
  it('formats durations', () => {
    expect(formatSeconds(42)).toBe('42 с')
    expect(formatSeconds(120)).toBe('2 мин')
  })
})

describe('survey', () => {
  const answer: SurveyAnswer = { ageBand: '16-17', plan5: 'unknown', contacts: '0', employers: '0', reasons: ['salary', 'study'], tryDay: 'yes', barrier: 'awkward' }
  it('accepts a full answer and refuses more than two reasons', () => {
    expect(surveySchema.safeParse(answer).success).toBe(true)
    expect(surveySchema.safeParse({ ...answer, reasons: ['salary', 'study', 'ecology'] }).success).toBe(false)
    expect(surveySchema.safeParse({ ...answer, name: 'Айгерим' }).success).toBe(false)
  })
  it('summary for the README has sample size, recruitment, main result and limits', () => {
    const s = summarizeSurvey([answer, { ...answer, tryDay: 'no' as const, employers: '3-5' as const }])
    expect(s.n).toBe(2)
    expect(s.tryDay.yesOrMaybe).toBe(1)
    expect(s.employers.none).toBe(1)
    const md = surveySummaryMarkdown(s, 'ссылка в чате 10 класса школы')
    for (const part of ['Размер выборки: 2', 'Способ набора: ссылка в чате 10 класса школы', 'Главный результат', 'Ограничения']) expect(md).toContain(part)
  })
  it('says so when there are no answers yet', () => {
    expect(surveySummaryMarkdown(summarizeSurvey([]), '—')).toContain('Ответов пока нет')
  })
})
