import { describe, expect, it } from 'vitest'
import { parseCoords } from '@/lib/geo'

describe('parseCoords', () => {
  it('reads a point copied from a map', () => {
    expect(parseCoords(' 50.0547, 72.9647 ')).toEqual({ lat: 50.0547, lng: 72.9647 })
    expect(parseCoords('50.0547 72.9647')).toEqual({ lat: 50.0547, lng: 72.9647 })
  })
  it('refuses text, one number and points outside Kazakhstan (including swapped lat/lng)', () => {
    expect(parseCoords('Темиртау')).toBeNull()
    expect(parseCoords('50.05')).toBeNull()
    expect(parseCoords('72.9647, 50.0547')).toBeNull()
    expect(parseCoords('55.75, 37.62')).toBeNull()
  })
})
