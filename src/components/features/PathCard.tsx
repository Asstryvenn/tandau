import type { ReactNode } from 'react'
import { LinkButton } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'

/**
 * One of the two paths. Both cards are built here so they cannot drift apart:
 * same size, same layout, same filled button — only the colour differs (stay / go).
 */
export function PathCard({ tone, title, children, cta }: { tone: 'stay' | 'go'; title: string; children: ReactNode; cta: { href: string; label: string } }) {
  return (
    <section className={cn('flex flex-col gap-4 rounded-3xl p-5', tone === 'stay' ? 'bg-stay-soft' : 'bg-go-soft')} data-path={tone}>
      <h2 className={cn('font-display text-2xl font-bold leading-tight', tone === 'stay' ? 'text-stay' : 'text-go')}>{title}</h2>
      <div className="flex-1 space-y-3">{children}</div>
      <LinkButton href={cta.href} variant={tone} size="lg" className="w-full" data-testid={`path-cta-${tone}`}>
        {cta.label}
      </LinkButton>
    </section>
  )
}
