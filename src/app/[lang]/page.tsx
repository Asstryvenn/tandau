import { Suspense } from 'react'
import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { LinkButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { OpenCounter } from '@/components/features/OpenCounter'

const PLACE_ID = 'temirtau'

export default async function HomePage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  const steps = [dict.home.steps.one, dict.home.steps.two, dict.home.steps.three]

  return (
    <div className="space-y-8">
      <section className="space-y-5">
        <p className="text-sm font-semibold uppercase tracking-wider text-accent">{dict.home.eyebrow}</p>
        <h1 className="text-display">{dict.home.title}</h1>
        <p className="max-w-2xl text-lg text-muted">{dict.home.lead}</p>
        <div className="flex flex-wrap gap-3">
          <LinkButton href={`/${locale}/start`} size="lg">
            {dict.home.cta}
          </LinkButton>
          <LinkButton href="#how" variant="secondary" size="lg">
            {dict.home.how}
          </LinkButton>
        </div>
        <p className="text-sm text-muted">{dict.home.noAccount}</p>
      </section>

      <Card>
        <Suspense fallback={<Skeleton className="h-12 w-64" />}>
          <OpenCounter dict={dict} placeId={PLACE_ID} />
        </Suspense>
      </Card>

      <section id="how" className="grid gap-3 sm:grid-cols-3">
        {steps.map((text, i) => (
          <Card key={i} className="rise-in space-y-2" style={{ ['--i' as string]: i }}>
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-accent-soft font-bold text-accent">
              {i + 1}
            </span>
            <p className="font-medium">{text}</p>
          </Card>
        ))}
      </section>

      <p className="rounded-[var(--radius-card)] bg-go-soft p-5 font-medium text-go">{dict.home.leaving}</p>
    </div>
  )
}
