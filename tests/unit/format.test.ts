import { describe, expect, it } from 'vitest'
import { formatDuration, formatSlotTime } from '@/lib/format'

describe('formatSlotTime', () => {
  it('always shows Temirtau time (UTC+5)', () => {
    expect(formatSlotTime('2026-12-14T05:00:00Z', 'ru')).toBe('14 декабря, 10:00')
    expect(formatSlotTime('2026-12-14T05:00:00Z', 'kk')).toBe('14 желтоқсан, 10:00')
    expect(formatSlotTime('2026-12-14T20:30:00Z', 'ru')).toBe('15 декабря, 01:30')
  })
})

describe('formatDuration', () => {
  it('hours and minutes', () => {
    expect(formatDuration(120, 'ru')).toBe('2 ч')
    expect(formatDuration(90, 'kk')).toBe('1 сағ 30 мин')
    expect(formatDuration(45, 'ru')).toBe('45 мин')
  })
})
