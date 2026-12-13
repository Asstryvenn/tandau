'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { Dictionary } from '@/i18n/dictionaries'
import { send } from '@/lib/client/send'
import { clearDevice } from '@/lib/offline/queue'
import { Button } from '@/components/ui/Button'
import { ChoiceGroup } from '@/components/ui/ChoiceGroup'
import { Notice } from '@/components/ui/Notice'

const RATINGS = ['1', '2', '3', '4', '5'] as const
type Rating = (typeof RATINGS)[number]
const area = 'w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base'

/** After a held meeting: a rating and three short optional answers. */
export function StudentFeedbackForm({ bookingId, t }: { bookingId: string; t: Pick<Dictionary, 'feedback' | 'errors'> }) {
  const router = useRouter()
  const [rating, setRating] = useState<Rating | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const f = t.feedback

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!rating) return setError(f.needRating)
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError(null)
    const { error } = await send(
      '/api/feedback',
      'POST',
      {
        author: 'student',
        bookingId,
        rating: Number(rating),
        learned: String(form.get('learned') ?? ''),
        liked: String(form.get('liked') ?? ''),
        barrier: String(form.get('barrier') ?? ''),
      },
      t.errors,
    )
    setBusy(false)
    if (error) return setError(error)
    setDone(true)
    router.refresh()
  }

  if (done) return <Notice tone="success">{f.sent}</Notice>
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="feedback-form">
      <h2 className="text-xl font-bold">{f.title}</h2>
      <p className="text-muted">{f.lead}</p>
      <ChoiceGroup name="rating" legend={f.rating} options={RATINGS.map((r) => ({ value: r, label: f.ratingOption[r] }))} value={rating} onChange={setRating} />
      {(['learned', 'liked', 'barrier'] as const).map((name) => (
        <label key={name} className="block space-y-2">
          <span className="font-semibold">{f[name]}</span>
          <textarea name={name} className={area} rows={2} maxLength={500} />
        </label>
      ))}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" size="lg" loading={busy}>
        {f.send}
      </Button>
    </form>
  )
}

/** Host, after "came": would you invite this student again? One tap, counted in the reinvite rate. */
export function OrgReinvite({ bookingId, answer, t }: { bookingId: string; answer: boolean | null; t: Pick<Dictionary, 'orgFeedback' | 'errors'> }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (answer !== null) return <p className="text-sm text-muted">{answer ? t.orgFeedback.savedYes : t.orgFeedback.savedNo}</p>
  async function answerWith(wouldInviteAgain: boolean) {
    setBusy(true)
    const { error } = await send('/api/feedback', 'POST', { author: 'org', bookingId, wouldInviteAgain }, t.errors)
    setBusy(false)
    if (error) return setError(error)
    router.refresh()
  }
  return (
    <div className="space-y-2">
      <p className="font-semibold">{t.orgFeedback.question}</p>
      <div className="flex gap-2">
        <Button variant="secondary" loading={busy} onClick={() => answerWith(true)}>
          {t.orgFeedback.yes}
        </Button>
        <Button variant="secondary" loading={busy} onClick={() => answerWith(false)}>
          {t.orgFeedback.no}
        </Button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  )
}

export function DeleteMyData({ locale, t }: { locale: 'kk' | 'ru'; t: Pick<Dictionary, 'me' | 'errors'> }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [state, setState] = useState<{ done?: boolean; error?: string | null }>({})
  async function remove() {
    if (!window.confirm(t.me.deleteConfirm)) return
    setBusy(true)
    try {
      const res = await fetch('/api/sessions/me', { method: 'DELETE' })
      if (!res.ok && res.status !== 401) throw new Error(String(res.status))
      await clearDevice()
      setState({ done: true })
      // Not router.refresh(): the page would re-render without a session and drop this confirmation with it.
      router.replace(`/${locale}/me?deleted=1`)
    } catch {
      setState({ error: navigator.onLine ? t.errors.internal : t.errors.offline })
    }
    setBusy(false)
  }
  if (state.done)
    return (
      <Notice tone="success">
        {t.me.deleted} <a className="underline" href={`/${locale}`}>Таңдау</a>
      </Notice>
    )
  return (
    <div className="space-y-2">
      <Button variant="danger" loading={busy} onClick={remove}>
        {t.me.delete}
      </Button>
      {state.error ? <Notice tone="error">{state.error}</Notice> : null}
    </div>
  )
}
