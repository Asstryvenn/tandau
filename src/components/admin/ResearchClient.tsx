'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { Dictionary } from '@/i18n/dictionaries'
import { METHOD_RU, SEGMENT_RU, STATUS_RU } from '@/lib/research'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Notice'
import { clean, field, Input, opt, Select, useApi } from './AdminClient'

type Errors = Dictionary['errors']

function TextArea({ label, name, ...rest }: { label: string; name: string } & React.ComponentProps<'textarea'>) {
  return (
    <label className="block space-y-1 text-sm font-semibold">
      <span>{label}</span>
      <textarea name={name} rows={3} className={`${field} py-2`} {...rest} />
    </label>
  )
}

export function InterviewForm({ errors, today }: { errors: Errors; today: string }) {
  const { call, pending, error } = useApi(errors)
  const [done, setDone] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const f = new FormData(form)
    const ok = await call('/api/admin/research/interviews', 'POST', {
      heldOn: f.get('heldOn'),
      segment: f.get('segment'),
      who: clean(f.get('who')),
      method: f.get('method'),
      quote: clean(f.get('quote')),
      insight: clean(f.get('insight')),
      productChange: clean(f.get('productChange')),
    })
    if (ok) {
      form.reset()
      setDone(true)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="interview-form">
      <div className="grid gap-4 sm:grid-cols-3">
        <Input label="Дата *" name="heldOn" type="date" defaultValue={today} required />
        <Select label="Кто это" name="segment" options={opt(SEGMENT_RU)} />
        <Select label="Как говорили" name="method" options={opt(METHOD_RU)} />
      </div>
      <Input label="Кто: возрастная группа и роль, без имени *" name="who" required maxLength={120} placeholder="16–17 лет, ученица 10 класса" />
      <TextArea label="Главное дословно *" name="quote" required maxLength={2000} />
      <TextArea label="Что поняли" name="insight" maxLength={1000} />
      <TextArea label="Что изменили в продукте" name="productChange" maxLength={1000} />
      <Button type="submit" loading={pending}>
        Добавить интервью
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : done ? <Notice tone="success">Интервью добавлено.</Notice> : null}
    </form>
  )
}

export function DeleteButton({ url, confirm, errors }: { url: string; confirm: string; errors: Errors }) {
  const { call, pending, error } = useApi(errors)
  return (
    <span className="inline-flex items-center gap-2">
      <Button variant="ghost" loading={pending} onClick={() => window.confirm(confirm) && call(url, 'DELETE', {})}>
        Удалить
      </Button>
      {error ? <span className="text-sm text-danger">{error}</span> : null}
    </span>
  )
}

export function PlanHypothesesButton({ errors }: { errors: Errors }) {
  const { call, pending, error } = useApi(errors)
  const [added, setAdded] = useState<number | null>(null)
  return (
    <div className="space-y-2">
      <Button
        variant="secondary"
        loading={pending}
        onClick={async () => setAdded((await call<{ added: number }>('/api/admin/research/hypotheses/plan', 'POST', {}))?.added ?? null)}
      >
        Добавить 5 стартовых гипотез из плана
      </Button>
      {added !== null ? <p className="text-sm text-muted">Добавлено: {added}.</p> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  )
}

export function HypothesisForm({ errors }: { errors: Errors }) {
  const { call, pending, error } = useApi(errors)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (await call('/api/admin/research/hypotheses', 'POST', { statement: clean(new FormData(form).get('statement')) })) form.reset()
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div className="min-w-64 flex-1">
        <Input label="Новая гипотеза" name="statement" required maxLength={500} />
      </div>
      <Button type="submit" variant="secondary" loading={pending}>
        Добавить
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </form>
  )
}

type H = { id: string; asked_whom: string | null; learned: string | null; status: string; product_change: string | null }
export function HypothesisEditor({ h, errors }: { h: H; errors: Errors }) {
  const { call, pending, error } = useApi(errors)
  const [saved, setSaved] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    setSaved(false)
    const ok = await call(`/api/admin/research/hypotheses/${h.id}`, 'PATCH', {
      askedWhom: clean(f.get('askedWhom')),
      learned: clean(f.get('learned')),
      status: f.get('status'),
      productChange: clean(f.get('productChange')),
    })
    setSaved(Boolean(ok))
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Подтвердилась?" name="status" defaultValue={h.status} options={opt(STATUS_RU)} />
        <Input label="Кого спрашивали" name="askedWhom" defaultValue={h.asked_whom ?? ''} maxLength={300} placeholder="3 школьника 10 класса, 1 родитель" />
      </div>
      <TextArea label="Что узнали" name="learned" defaultValue={h.learned ?? ''} maxLength={1000} />
      <TextArea label="Что изменили" name="productChange" defaultValue={h.product_change ?? ''} maxLength={1000} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" loading={pending}>
          Сохранить
        </Button>
        {saved ? <span className="text-sm text-stay">Сохранено.</span> : null}
        <DeleteButton url={`/api/admin/research/hypotheses/${h.id}`} confirm="Удалить гипотезу?" errors={errors} />
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </form>
  )
}

export function TestSessionForm({ errors, locale }: { errors: Errors; locale: string }) {
  const router = useRouter()
  const { call, pending, error } = useApi(errors)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const age = clean(f.get('age'))
    const data = await call<{ id: string }>('/api/admin/research/sessions', 'POST', {
      label: clean(f.get('label')),
      age: age ? Number(age) : null,
      role: clean(f.get('role')),
      round: Number(f.get('round')),
      device: clean(f.get('device')),
    })
    if (data?.id) router.push(`/${locale}/admin/research/test/${data.id}`)
  }
  return (
    <form onSubmit={submit} className="space-y-4" data-testid="test-session-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Метка респондента * (без имени)" name="label" required maxLength={20} placeholder="Р1" />
        <Input label="Возраст" name="age" type="number" min={10} max={99} />
        <Input label="Роль *" name="role" required maxLength={80} placeholder="ученик 9 класса" />
        <Select label="Раунд" name="round" options={[['1', '1 — до исправлений'], ['2', '2 — после исправлений']]} />
      </div>
      <Input label="Устройство" name="device" maxLength={80} placeholder="Android, Chrome" />
      <Button type="submit" loading={pending}>
        Начать тест
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </form>
  )
}

const KINDS = [
  ['interviews', 'Интервью'],
  ['hypotheses', 'Гипотезы'],
  ['tests', 'Юзабилити-тесты'],
  ['survey', 'Опрос'],
] as const

/** Markdown for the README: copy and paste. */
export function ExportPanel() {
  const [kind, setKind] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [method, setMethod] = useState('')
  const [copied, setCopied] = useState(false)
  async function load(k: string) {
    setKind(k)
    setCopied(false)
    const q = k === 'survey' && method.trim() ? `?method=${encodeURIComponent(method.trim())}` : ''
    const res = await fetch(`/api/admin/export/${k}${q}`).catch(() => null)
    setText(res?.ok ? await res.text() : 'Не удалось выгрузить. Проверьте сеть и вход.')
  }
  return (
    <div className="space-y-3" data-testid="export-panel">
      <Input
        label="Как набирали участников опроса (попадёт в сводку)"
        name="method"
        value={method}
        onChange={(e) => setMethod(e.target.value)}
        maxLength={300}
        placeholder="ссылка в чатах 9–11 классов школы № …, QR на стенде"
      />
      <div className="flex flex-wrap gap-2">
        {KINDS.map(([k, label]) => (
          <Button key={k} variant={kind === k ? 'primary' : 'secondary'} onClick={() => load(k)}>
            {label}
          </Button>
        ))}
      </div>
      {kind ? (
        <>
          <textarea readOnly value={text} rows={10} className={`${field} py-2 font-mono text-xs`} aria-label="Markdown для README" data-testid="export-text" />
          <Button
            variant="ghost"
            onClick={async () => {
              await navigator.clipboard?.writeText(text).catch(() => null)
              setCopied(true)
            }}
          >
            {copied ? 'Скопировано' : 'Скопировать'}
          </Button>
        </>
      ) : null}
    </div>
  )
}
