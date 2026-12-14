'use client'

import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'

type Step = { title: string; text: string }
export type GuideText = { hi: string; steps: Step[]; next: string; done: string; skip: string }

const SEEN_KEY = 'tandau-guide-seen'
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
 * First-visit guide on the home page: the mascot explains the three steps one by one.
 * Inline (not a modal), so it never covers the page; shown once, remembered in localStorage.
 */
export function Guide({ t, startHref }: { t: GuideText; startHref: string }) {
  // Server and first paint: treat as seen (render nothing); the client then reads localStorage.
  const seen = useSyncExternalStore(noop, readSeen, () => true)
  const [step, setStep] = useState(0)
  const [closed, setClosed] = useState(false)

  if (seen || closed) return null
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
    <section aria-label={t.hi} aria-live="polite" className="rise-in space-y-4 rounded-card border border-accent bg-surface p-5">
      <div className="flex items-start gap-4">
        <Mascot />
        <div className="space-y-1">
          {step === 0 ? <p className="text-sm font-semibold text-accent">{t.hi}</p> : null}
          <h2 className="font-display text-lg font-semibold leading-snug">{current.title}</h2>
          <p className="text-muted">{current.text}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex gap-1.5" aria-hidden>
          {t.steps.map((_, i) => (
            <span key={i} className={i === step ? 'h-2 w-6 rounded-full bg-accent' : 'size-2 rounded-full bg-line'} />
          ))}
        </span>
        <span className="ml-auto flex gap-2">
          {last ? null : (
            <button type="button" onClick={close} className="pressable min-h-11 rounded-full px-4 text-sm font-semibold text-muted">
              {t.skip}
            </button>
          )}
          {last ? (
            <Link href={startHref} onClick={close} className="pressable inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-accent-ink">
              {t.done}
            </Link>
          ) : (
            <button type="button" onClick={() => setStep(step + 1)} className="pressable min-h-11 rounded-full bg-accent px-5 font-semibold text-accent-ink">
              {t.next}
            </button>
          )}
        </span>
      </div>
    </section>
  )
}
