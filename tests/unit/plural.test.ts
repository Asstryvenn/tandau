import { describe, expect, it } from 'vitest'
import { plural } from '@/i18n/format'
import ru from '@/i18n/messages/ru.json'
import kk from '@/i18n/messages/kk.json'

const forms = { one: 'открытое приглашение', few: 'открытых приглашения', many: 'открытых приглашений', other: 'открытого приглашения' }

describe('plural', () => {
  it('picks Russian forms by number', () => {
    expect(plural('ru', 1, forms)).toBe('открытое приглашение')
    expect(plural('ru', 21, forms)).toBe('открытое приглашение')
    expect(plural('ru', 2, forms)).toBe('открытых приглашения')
    expect(plural('ru', 4, forms)).toBe('открытых приглашения')
    expect(plural('ru', 5, forms)).toBe('открытых приглашений')
    expect(plural('ru', 11, forms)).toBe('открытых приглашений')
    expect(plural('ru', 12, forms)).toBe('открытых приглашений')
  })

  it('Kazakh nouns do not change after a number', () => {
    for (const n of [1, 2, 5, 21]) expect(plural('kk', n, kk.home.counter)).toBe('ашық шақыру')
  })

  it('every plural form in the dictionaries is filled', () => {
    for (const dict of [ru.home.counter, kk.home.counter]) {
      expect(Object.keys(dict).sort()).toEqual(['few', 'many', 'one', 'other'])
    }
    expect(plural('ru', 7, ru.home.counter)).toBe('открытых приглашений')
  })
})
