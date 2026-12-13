'use client'

import { useState, type FormEvent } from 'react'
import type { Dictionary } from '@/i18n/dictionaries'
import { INDUSTRIES } from '@/lib/calc/calc'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Notice'
import { Input, Select, clean, useApi } from './AdminClient'

type Errors = Dictionary['errors']
const YEARS = [1, 3, 5] as const
const money = (v: FormDataEntryValue | null) => {
  const s = clean(v)?.replace(/\s/g, '')
  return s ? Number(s) : undefined
}

/**
 * A career path exactly as an employer told it: role and pay at year 1, 3 and 5, who said it and when.
 * A step without a role is skipped; pay may stay empty ("нет данных"), never guessed.
 */
export function CareerPathForm({ errors, interests, industries }: { errors: Errors; interests: Record<string, string>; industries: Record<string, string> }) {
  const { call, pending, error } = useApi(errors)
  const [done, setDone] = useState<string | null>(null)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const f = new FormData(form)
    const steps = YEARS.flatMap((y) => {
      const roleRu = clean(f.get(`roleRu${y}`))
      if (!roleRu) return []
      return [
        {
          year: y,
          roleRu,
          roleKk: clean(f.get(`roleKk${y}`)),
          salaryMin: money(f.get(`salaryMin${y}`)),
          salaryMax: money(f.get(`salaryMax${y}`)),
          source: clean(f.get(`source${y}`)) ?? clean(f.get('sourceNote')),
          sourceUrl: clean(f.get(`sourceUrl${y}`)),
          asOf: clean(f.get(`asOf${y}`)),
        },
      ]
    })
    const body = {
      titleRu: clean(f.get('titleRu')),
      titleKk: clean(f.get('titleKk')),
      industry: f.get('industry'),
      tags: f.getAll('tags'),
      sourceNote: clean(f.get('sourceNote')),
      steps,
    }
    const data = await call<{ id: string }>('/api/admin/career-paths', 'POST', body)
    if (data) {
      setDone(`Путь «${body.titleRu}» добавлен.`)
      form.reset()
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Путь (рус.) *" name="titleRu" required minLength={2} maxLength={120} placeholder="Оператор → мастер участка" />
        <Input label="Путь (каз.)" name="titleKk" maxLength={120} />
        <Select label="Сфера" name="industry" options={INDUSTRIES.map((i) => [i, industries[i] ?? i] as const)} />
        <Input label="Кто рассказал и когда (общая пометка)" name="sourceNote" maxLength={300} placeholder="Звонок HR, 12.12.2026" />
      </div>
      <fieldset className="space-y-1 text-sm">
        <legend className="font-semibold">Интересы</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {Object.entries(interests).map(([value, text]) => (
            <label key={value} className="inline-flex min-h-11 items-center gap-2">
              <input type="checkbox" name="tags" value={value} className="size-5" />
              {text}
            </label>
          ))}
        </div>
      </fieldset>
      {YEARS.map((y) => (
        <fieldset key={y} className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-2">
          <legend className="px-1 font-semibold">{y === 1 ? 'Первый год' : `Через ${y} ${y === 3 ? 'года' : 'лет'}`}</legend>
          <Input label="Должность (рус.)" name={`roleRu${y}`} maxLength={120} />
          <Input label="Должность (каз.)" name={`roleKk${y}`} maxLength={120} />
          <Input label="Зарплата от, ₸ (пусто = нет данных)" name={`salaryMin${y}`} inputMode="numeric" />
          <Input label="Зарплата до, ₸" name={`salaryMax${y}`} inputMode="numeric" />
          <Input label="Источник шага (кто сказал)" name={`source${y}`} maxLength={200} />
          <Input label="Ссылка (если есть)" name={`sourceUrl${y}`} type="url" />
          <Input label="Дата" name={`asOf${y}`} type="date" />
        </fieldset>
      ))}
      <Button type="submit" loading={pending}>
        Добавить путь
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : done ? <Notice tone="success">{done}</Notice> : null}
    </form>
  )
}

export function CareerPathDelete({ id, errors }: { id: string; errors: Errors }) {
  const { call, pending, error } = useApi(errors)
  return (
    <div className="space-y-1">
      <Button variant="ghost" loading={pending} onClick={() => confirm('Удалить путь?') && call(`/api/admin/career-paths/${id}`, 'DELETE', {})}>
        Удалить
      </Button>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  )
}
