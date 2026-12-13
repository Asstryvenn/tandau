/** Kazakhstan's bounding box: a point outside it is a typo, not an organization in Temirtau. */
export const KZ_BOUNDS = { lat: { min: 40.5, max: 55.5 }, lng: { min: 46.4, max: 87.4 } } as const

/** "50.0547, 72.9647" (as copied from a map) -> { lat, lng }; null if it is not a point in Kazakhstan. */
export function parseCoords(text: string): { lat: number; lng: number } | null {
  const parts = text.trim().split(/[\s,;]+/).filter(Boolean)
  if (parts.length !== 2) return null
  const [lat, lng] = parts.map(Number) as [number, number]
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < KZ_BOUNDS.lat.min || lat > KZ_BOUNDS.lat.max || lng < KZ_BOUNDS.lng.min || lng > KZ_BOUNDS.lng.max) return null
  return { lat, lng }
}
