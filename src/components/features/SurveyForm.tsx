'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import type { Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import { send } from '@/lib/client/send'
import { SURVEY_KEY, SURVEY_OPTIONS } from '@/lib/survey-options'
import { Button } from '@/components/ui/Button'
import { ChipGroup } from '@/components/ui/ChipGroup'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Notice } from '@/components/ui/Notice'

const SINGLE = ['ageBand', 'plan5', 'contacts', 'employers', 'tryDay', 'barrier'] as const
type Single = (typeof SINGLE)[number]
const DONE_KEY = `tandau:survey:${SURVEY_KEY}`

export function SurveyForm({ locale, t }: { locale: 'kk' | 'ru'; t: Pick<Dictionary, 'survey' | 'errors'> }) {
  const s = t.survey
  const [answers, setAnswers] = useState<Partial<Record<Single, string>>>({})
  const [reasons, setReasons] = useState<string[]>([])
  const [state, setState] = useState<'form' | 'done' | 'test' | 'already'>('form')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // One answer per phone (on top of the server's limit): remembered on this phone only.
  useEffect(() => {
    if (localStorage.getItem(DONE_KEY)) setState('already') // eslint-disable-line react-hooks/set-state-in-effect -- reads browser storage once on mount
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (SINGLE.some((k) => !answers[k]) || reasons.length === 0) return setError(s.missing)
    setBusy(true)
    setError(null)
    const { data, error } = await send('/api/survey', 'POST', { ...answers, reasons }, t.errors)
    setBusy(false)
    if (error) return setError(error)
    // Test answers (team or jury) do not block the phone from answering for real later.
    if (!data?.test) localStorage.setItem(DONE_KEY, String(Date.now()))
    setState(data?.test ? 'test' : 'done')
    window.scrollTo({ top: 0 })
  }

  if (state !== 'form')
    return (
      <div className="space-y-4" data-testid="survey-done">
        <Notice tone="success">{state === 'already' ? s.already : state === 'test' ? s.doneTest : s.done}</Notice>
        <Link className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2" href={`/${locale}`}>
          {s.cta}
        </Link>
      </div>
    )

  const q = s.q
  const single = (key: Single) => (
    <ChoiceGroup
      key={key}
      name={key}
      legend={q[key].legend}
      options={SURVEY_OPTIONS[key].map((v) => ({ value: v, label: (q[key].o as Record<string, string>)[v]! }))}
      value={answers[key] ?? null}
      onChange={(v) => setAnswers((a) => ({ ...a, [key]: v }))}
    />
  )
  return (
    <form onSubmit={submit} className="space-y-10" data-testid="survey-form">
      {single('ageBand')}
      {single('plan5')}
      {single('contacts')}
      {single('employers')}
      <ChipGroup
        name="reasons"
        legend={q.reasons.legend}
        hint={q.reasons.hint}
        options={SURVEY_OPTIONS.reasons.map((v) => ({ value: v, label: q.reasons.o[v] }))}
        values={reasons}
        max={2}
        counterText={fill(s.counter, { n: reasons.length, max: 2 })}
        maxText={s.max}
        onChange={setReasons}
      />
      {single('tryDay')}
      {single('barrier')}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" size="lg" loading={busy} className="w-full sm:w-auto">
        {s.submit}
      </Button>
    </form>
  )
}
