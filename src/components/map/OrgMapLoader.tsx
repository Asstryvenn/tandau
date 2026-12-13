'use client'

import dynamic from 'next/dynamic'
import { useSyncExternalStore } from 'react'
import type { MapPoint } from './OrgMap'

/**
 * Leaflet reads `window` when imported, so it loads only in the browser and only on this page:
 * the main page's bundle stays without it.
 */
const OrgMap = dynamic(() => import('./OrgMap'), {
  ssr: false,
  loading: () => <div className="h-80 w-full animate-pulse rounded-3xl bg-surface-2 sm:h-[28rem]" />,
})

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

/** Offline the tiles cannot load, so the map is skipped; the list on the page works without it. */
export function OrgMapLoader({ points, attribution, label, offline }: { points: MapPoint[]; attribution: string; label: string; offline: string }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
  if (!online) return <p className="rounded-3xl bg-surface p-5 font-medium shadow-card">{offline}</p>
  return <OrgMap points={points} attribution={attribution} label={label} />
}
