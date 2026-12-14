'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

type Step = { title: string; text: string }
export type GuideText = { hi: string; steps: Step[]; next: string; done: string; skip: string }

const SEEN_KEY = 'tandau-guide-seen'
/** Elements on the home page the mascot flies to, in order (data-tour attribute). */
const TARGETS = ['start', 'opps', 'map'] as const

const noop = () => () => {}
function readSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) === '1'
  } catch {
    return true // storage blocked: don't show the guide
  }
}

/** The mascot: the logo's sun with a face. */
export function Mascot({ className = 'size-16 shrink-0' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M32 4v7M12 12l5 5M52 12l-5 5M4 32h7M53 32h7" className="stroke-accent" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="36" r="20" className="fill-accent" />
      <circle cx="25" cy="33" r="3" className="fill-accent-ink" />
      <circle cx="39" cy="33" r="3" className="fill-accent-ink" />
      <path d="M24 42q8 7 16 0" fill="none" className="stroke-accent-ink" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/**
 * First-visit tour, Duolingo-style: the mascot flies from the main button to the invitations tile
 * to the map tile, the target is lit up and the rest of the page dims. Shown once (localStorage).
 * Position is set through the CSSOM (element.style), which the CSP allows; only transform and opacity animate.
 */
export function Guide({ t, startHref }: { t: GuideText; startHref: string }) {
  const seen = useSyncExternalStore(noop, readSeen, () => true)
  const [step, setStep] = useState(0)
  const [closed, setClosed] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const active = !seen && !closed

  useEffect(() => {
    if (!active) return
    const target = document.querySelector<HTMLElement>(`[data-tour="${TARGETS[step]}"]`)
    const box = boxRef.current
    if (!target || !box) return
    target.classList.add('tour-target')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' })
    let raf = 0
    const place = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = target.getBoundingClientRect()
        const w = box.offsetWidth
        const h = box.offsetHeight
        const x = Math.min(Math.max(12, r.left), window.innerWidth - w - 12)
        const below = r.bottom + 14
        const y = below + h < window.innerHeight - 8 ? below : Math.max(12, r.top - h - 14)
        box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
        box.dataset.placed = '1'
      })
    }
    place()
    const late = window.setTimeout(place, 450)
    window.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    return () => {
      target.classList.remove('tour-target')
      window.clearTimeout(late)
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [active, step])

  if (!active) return null
  const close = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      /* ignore */
    }
    setClosed(true)
  }
  const last = step === t.steps.length - 1
  const current = t.steps[step]!

  return (
    <div ref={boxRef} role="dialog" aria-label={t.hi} aria-live="polite" className="tour-box fixed left-0 top-0 z-50 w-[min(22rem,calc(100vw-24px))]">
      <div className="flex items-end gap-2">
        <Mascot className="tour-mascot size-14 shrink-0" />
        <div className="flex-1 space-y-2 rounded-card rounded-bl-md border-2 border-accent bg-surface p-4 shadow-lift">
          {step === 0 ? <p className="text-sm font-semibold text-accent">{t.hi}</p> : null}
          <p className="font-display font-semibold leading-snug">{current.title}</p>
          <p className="text-sm text-muted">{current.text}</p>
          <div className="flex items-center gap-2 pt-1">
            <span className="flex gap-1" aria-hidden>
              {t.steps.map((_, i) => (
                <span key={i} className={i === step ? 'h-1.5 w-4 rounded-full bg-accent' : 'size-1.5 rounded-full bg-line'} />
              ))}
            </span>
            <span className="ml-auto flex gap-1">
              {last ? null : (
                <button type="button" onClick={close} className="pressable min-h-11 rounded-full px-3 text-sm font-semibold text-muted">
                  {t.skip}
                </button>
              )}
              {last ? (
                <Link href={startHref} onClick={close} className="pressable inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink">
                  {t.done}
                </Link>
              ) : (
                <button type="button" onClick={() => setStep(step + 1)} className="pressable min-h-11 rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink">
                  {t.next}
                </button>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
