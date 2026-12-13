import { describe, expect, it } from 'vitest'
import { calcStayOrGo, subtract, sumRanges, type PlaceCalcData } from '@/lib/calc/calc'

const src = (name: string) => ({ name, url: 'https://stat.gov.kz/x', asOf: '2026-11-30' })
const place = (over: Partial<PlaceCalcData> = {}): PlaceCalcData => ({
  placeId: 'temirtau',
  costs: {
    rent_1room: { min: 150_000, max: 200_000, source: src('rent'), basis: 'area × price', isDemo: false },
    food: { min: 36_000, max: 45_000, source: src('food'), basis: null, isDemo: false },
    transport: { min: 4_400, max: 6_000, source: src('bus'), basis: null, isDemo: false },
  },
  median: { amount: 300_000, period: '2026', source: src('median'), geo: 'region' },
  start: null,
  ...over,
})

describe('range arithmetic', () => {
  it('leftover.min = income.min − costs.max and leftover.max = income.max − costs.min', () => {
    expect(subtract({ min: 300_000, max: 400_000 }, { min: 190_000, max: 251_000 })).toEqual({ min: 49_000, max: 210_000 })
  })
  it('a sum of ranges adds the bounds; a missing item makes the sum unknown', () => {
    expect(sumRanges([{ min: 1, max: 2 }, { min: 10, max: 20 }])).toEqual({ min: 11, max: 22 })
    expect(sumRanges([{ min: 1, max: 2 }, null])).toBeNull()
  })
})

describe('calcStayOrGo', () => {
  it('adds rent, food and transport and subtracts them from the median wage', () => {
    const { home } = calcStayOrGo({ home: place(), away: place({ placeId: 'astana' }), livesWithFamily: false })
    expect(home.costs).toEqual({ min: 190_400, max: 251_000 })
    expect(home.income).toEqual({ min: 300_000, max: 300_000 })
    expect(home.leftover).toEqual({ min: 49_000, max: 109_600 })
    expect(home.sources.map((s) => s.name)).toEqual(['rent', 'food', 'bus', 'median'])
  })

  it('without wage data the income and leftover are null ("нет данных"), never 0', () => {
    const { away } = calcStayOrGo({ home: place(), away: place({ placeId: 'astana', median: null }), livesWithFamily: false })
    expect(away.income).toBeNull()
    expect(away.leftover).toBeNull()
    expect(away.missing).toContain('income')
  })

  it('without one cost item the costs are null and the item is named', () => {
    const costs = { ...place().costs, food: null }
    const { home } = calcStayOrGo({ home: place({ costs }), away: place(), livesWithFamily: false })
    expect(home.costs).toBeNull()
    expect(home.leftover).toBeNull()
    expect(home.missing).toEqual(['food'])
  })

  it('living with family at home takes rent out of the home side only', () => {
    const { home, away } = calcStayOrGo({ home: place(), away: place({ placeId: 'astana' }), livesWithFamily: true })
    expect(home.costs).toEqual({ min: 40_400, max: 51_000 })
    expect(home.rentSkipped).toBe(true)
    expect(away.costs).toEqual({ min: 190_400, max: 251_000 })
    expect(home.sources.map((s) => s.name)).not.toContain('rent')
  })

  it('a starting salary from a real employer is shown next to the median and used for the leftover', () => {
    const start = { min: 200_000, max: 250_000, role: 'Оператор', source: src('call with employer') }
    const { home } = calcStayOrGo({ home: place({ start }), away: place(), livesWithFamily: false })
    expect(home.start).toEqual({ min: 200_000, max: 250_000 })
    expect(home.leftover).toEqual({ min: -51_000, max: 59_600 })
    expect(home.leftoverBasis).toBe('start')
  })

  it('test rows are reported so the page can mark them', () => {
    const costs = { ...place().costs, transport: { min: 1, max: 2, source: src('t'), basis: null, isDemo: true } }
    expect(calcStayOrGo({ home: place({ costs }), away: place(), livesWithFamily: false }).home.hasDemo).toBe(true)
  })
})
