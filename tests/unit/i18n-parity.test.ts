import { describe, expect, it } from 'vitest'
import ru from '@/i18n/messages/ru.json'
import kk from '@/i18n/messages/kk.json'
import { fill } from '@/i18n/format'

function flatten(obj: object, prefix = ''): Record<string, unknown> {
  return Object.entries(obj).reduce<Record<string, unknown>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    if (value && typeof value === 'object' && !Array.isArray(value)) Object.assign(acc, flatten(value, path))
    else acc[path] = value
    return acc
  }, {})
}

describe('translations', () => {
  const flatRu = flatten(ru)
  const flatKk = flatten(kk)

  it('kk and ru have exactly the same keys', () => {
    expect(Object.keys(flatKk).sort()).toEqual(Object.keys(flatRu).sort())
  })

  it('has no empty strings', () => {
    const empty = [...Object.entries(flatRu), ...Object.entries(flatKk)].filter(([, v]) => v === '')
    expect(empty).toEqual([])
  })

  it('uses the same {placeholders} in both languages', () => {
    const names = (s: unknown) => (typeof s === 'string' ? (s.match(/\{\w+\}/g) ?? []).sort() : [])
    for (const key of Object.keys(flatRu)) expect([key, names(flatKk[key])]).toEqual([key, names(flatRu[key])])
  })

  it('fill() replaces known placeholders and keeps unknown ones', () => {
    expect(fill('{n} мүмкіндік, {x}', { n: 3 })).toBe('3 мүмкіндік, {x}')
  })
})
