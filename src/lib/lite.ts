type Nav = {
  connection?: { saveData?: boolean; effectiveType?: string }
  deviceMemory?: number
}

/** Light mode for weak phones and slow or metered connections: no animations, no decorations. */
export function detectLite(nav: Nav): boolean {
  const c = nav.connection
  if (c?.saveData) return true
  if (c?.effectiveType && ['slow-2g', '2g', '3g'].includes(c.effectiveType)) return true
  return typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2
}
