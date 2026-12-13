'use client'

import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useRef } from 'react'

export type MapPoint = { id: string; name: string; lat: number; lng: number; isDemo: boolean; href: string; linkLabel: string }

/** Temirtau, city centre. */
const CENTER: L.LatLngTuple = [50.0547, 72.9647]

/**
 * OpenStreetMap tiles with one circle per organization. Circles need no marker images,
 * and popups are built from text nodes, so names from the database are never parsed as HTML.
 */
export default function OrgMap({ points, attribution, label }: { points: MapPoint[]; attribution: string; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!box.current) return
    const map = L.map(box.current, { center: CENTER, zoom: 12, scrollWheelZoom: false })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution }).addTo(map)
    const colour = getComputedStyle(box.current).getPropertyValue('--color-accent').trim() || '#5b4bff'
    for (const p of points) {
      const popup = document.createElement('div')
      const name = document.createElement('strong')
      name.textContent = p.name
      const link = document.createElement('a')
      link.href = p.href
      link.textContent = p.linkLabel
      link.style.display = 'block'
      popup.append(name, link)
      L.circleMarker([p.lat, p.lng], { radius: 10, color: colour, weight: 3, fillOpacity: p.isDemo ? 0.2 : 0.6 })
        .bindPopup(popup)
        .addTo(map)
    }
    if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [24, 24], maxZoom: 15 })
    return () => {
      map.remove()
    }
  }, [points, attribution])
  return <div ref={box} role="region" aria-label={label} className="h-80 w-full overflow-hidden rounded-3xl border border-line sm:h-[28rem]" data-testid="org-map" />
}
