import type { ReactNode } from 'react'
import { cn } from './cn'

type Tone = 'error' | 'info' | 'success'

const tones: Record<Tone, string> = {
  error: 'border-danger text-danger bg-surface',
  info: 'border-go text-ink bg-go-soft',
  success: 'border-stay text-ink bg-stay-soft',
}

/** Inline message. Errors are announced by screen readers (role="alert"). */
export function Notice({ tone = 'info', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('rounded-2xl border-l-4 px-4 py-3 font-medium', tones[tone], className)}>
      {children}
    </div>
  )
}
