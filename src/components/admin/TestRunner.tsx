'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { Dictionary } from '@/i18n/dictionaries'
import { formatSeconds } from '@/lib/export/markdown'
import { OUTCOME_RU, TEST_TASKS } from '@/lib/research'
import { SUS_ITEMS, SUS_SCALE } from '@/lib/sus'
import { Button } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Notice } from '@/components/ui/Notice'
import { field, useApi } from './AdminClient'

type Errors = Dictionary['errors']
type Outcome = keyof typeof OUTCOME_RU

/**
 * Testing mode, run by a team member next to the student: task card → «Старт» → timer → outcome → what got in the way.
 * After the three tasks, the student fills SUS (in their language). The team never types the student's name.
 */
export function TestRunner({
  sessionId,
  label,
  done,
  susDone,
  locale,
  errors,
}: {
  sessionId: string
  label: string
  done: string[]
  susDone: number | null
  locale: string
  errors: Errors
}) {
  const firstOpen = TEST_TASKS.findIndex((t) => !done.includes(t.key))
  const [index, setIndex] = useState(firstOpen === -1 ? TEST_TASKS.length : firstOpen)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [stoppedAt, setStoppedAt] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [obstacles, setObstacles] = useState('')
  const [lang, setLang] = useState<'ru' | 'kk'>('ru')
  const { call, pending, error } = useApi(errors)

  useEffect(() => {
    if (startedAt === null || stoppedAt !== null) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [startedAt, stoppedAt])

  const seconds = startedAt === null ? 0 : Math.max(0, Math.round(((stoppedAt ?? now) - startedAt) / 1000))

  async function save() {
    if (!outcome) return
    const task = TEST_TASKS[index]!
    const ok = await call(`/api/admin/research/sessions/${sessionId}/results`, 'POST', {
      taskKey: task.key,
      outcome,
      seconds,
      obstacles: obstacles.trim() || undefined,
    })
    if (!ok) return
    setIndex(index + 1)
    setStartedAt(null)
    setStoppedAt(null)
    setOutcome(null)
    setObstacles('')
  }

  const langSwitch = (
    <div className="flex gap-2" role="group" aria-label="Язык для респондента">
      {(['ru', 'kk'] as const).map((l) => (
        <Button key={l} variant={lang === l ? 'primary' : 'ghost'} onClick={() => setLang(l)}>
          {l === 'ru' ? 'Русский' : 'Қазақша'}
        </Button>
      ))}
    </div>
  )

  if (index >= TEST_TASKS.length)
    return <Sus sessionId={sessionId} label={label} already={susDone} lang={lang} langSwitch={langSwitch} locale={locale} errors={errors} />

  const task = TEST_TASKS[index]!
  return (
    <div className="space-y-6" data-testid="test-runner">
      <p className="text-eyebrow text-accent">
        {label} · задача {index + 1} из {TEST_TASKS.length}
      </p>
      {langSwitch}
      <div className="rounded-3xl border-2 border-line bg-surface p-6">
        <p className="text-title" lang={lang} data-testid="task-text">
          {task[lang]}
        </p>
        <p className="mt-3 text-sm text-muted">Засчитываем, когда: {task.done}</p>
      </div>
      {startedAt === null ? (
        <Button size="lg" onClick={() => {
          const t = Date.now()
          setStartedAt(t)
          setNow(t)
        }}>
          Старт
        </Button>
      ) : (
        <div className="space-y-5">
          <p className="font-display text-4xl font-bold tabular-nums" aria-live="off" data-testid="timer">
            {formatSeconds(seconds)}
          </p>
          {stoppedAt === null ? (
            <Button size="lg" variant="secondary" onClick={() => setStoppedAt(Date.now())}>
              Стоп
            </Button>
          ) : (
            <>
              <ChoiceGroup
                name="outcome"
                legend="Получилось?"
                options={(Object.keys(OUTCOME_RU) as Outcome[]).map((v) => ({ value: v, label: OUTCOME_RU[v] }))}
                value={outcome}
                onChange={setOutcome}
              />
              <label className="block space-y-1 font-semibold">
                <span>Что мешало</span>
                <textarea value={obstacles} onChange={(e) => setObstacles(e.target.value)} rows={3} maxLength={1000} className={`${field} py-2`} />
              </label>
              <Button size="lg" loading={pending} disabled={!outcome} onClick={save}>
                {index + 1 < TEST_TASKS.length ? 'Сохранить и к следующей задаче' : 'Сохранить и перейти к опроснику SUS'}
              </Button>
            </>
          )}
        </div>
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  )
}

function Sus({
  sessionId,
  label,
  already,
  lang,
  langSwitch,
  locale,
  errors,
}: {
  sessionId: string
  label: string
  already: number | null
  lang: 'ru' | 'kk'
  langSwitch: React.ReactNode
  locale: string
  errors: Errors
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(Array(10).fill(null))
  const [score, setScore] = useState<number | null>(already)
  const { call, pending, error } = useApi(errors)
  if (score !== null)
    return (
      <div className="space-y-4" data-testid="sus-done">
        <Notice tone="success">
          {label}: тест завершён. SUS — {String(score).replace('.', ',')} из 100.
        </Notice>
        <Link className="font-semibold underline underline-offset-2" href={`/${locale}/admin/research`}>
          К журналу доказательств
        </Link>
      </div>
    )
  const complete = answers.every((a) => a !== null)
  return (
    <div className="space-y-6" data-testid="sus-form">
      <p className="text-eyebrow text-accent">{label} · опросник SUS</p>
      {langSwitch}
      <p className="text-muted" lang={lang}>
        {SUS_SCALE[lang][0]} … {SUS_SCALE[lang][1]}
      </p>
      <ol className="space-y-6">
        {SUS_ITEMS.map((item, i) => (
          <li key={i}>
            <fieldset className="space-y-2">
              <legend className="font-semibold" lang={lang}>
                {i + 1}. {item[lang]}
              </legend>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((v) => (
                  <label key={v} className="cursor-pointer">
                    <input
                      type="radio"
                      name={`sus-${i}`}
                      value={v}
                      checked={answers[i] === v}
                      onChange={() => setAnswers((a) => a.map((x, j) => (j === i ? v : x)))}
                      className="peer sr-only"
                    />
                    <span className="grid size-12 place-items-center rounded-full border-2 border-line font-bold peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-[var(--focus)]">
                      {v}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      <Button
        size="lg"
        loading={pending}
        disabled={!complete}
        onClick={async () => {
          const data = await call<{ score: number }>(`/api/admin/research/sessions/${sessionId}/sus`, 'POST', { answers })
          if (data) setScore(data.score)
        }}
      >
        Сохранить ответы
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  )
}
