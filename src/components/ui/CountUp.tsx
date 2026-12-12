'use client'

import { useEffect, useRef, useState } from 'react'

/** Counts from 0 to value once. Shows the final number at once with reduced motion. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const calm =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-lite')
    if (calm || value <= 1) return
    const duration = 700
    const t0 = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(eased * value))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    // The first frame (p close to 0) shows about 0, so no setState is needed here.
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <span className={className} aria-label={String(value)}>
      {shown}
    </span>
  )
}
