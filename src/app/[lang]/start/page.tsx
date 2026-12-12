import { Suspense } from 'react'
import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { getCurrentSession } from '@/server/session'
import { LinkButton } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { OnboardingStepper } from '@/components/features/OnboardingStepper'

export async function generateMetadata() {
  const dict = await getDictionary()
  return { title: `${dict.onboarding.title} — ${dict.brand.name}` }
}

export default async function StartPage({ searchParams }: PageProps<'/[lang]/start'>) {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-8">
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <StartGate locale={locale} dict={dict} again={searchParams.then((p) => p.again === '1')} />
      </Suspense>
    </div>
  )
}

/** A student who already answered gets "continue" instead of the questions again. */
async function StartGate({
  locale,
  dict,
  again,
}: {
  locale: 'kk' | 'ru'
  dict: Awaited<ReturnType<typeof getDictionary>>
  again: Promise<boolean>
}) {
  const [session, restart] = await Promise.all([getCurrentSession(), again])
  if (session && !restart) {
    return (
      <section className="space-y-5">
        <h1 className="text-display">{dict.onboarding.existing.title}</h1>
        <p className="text-lg text-muted">{dict.onboarding.existing.text}</p>
        <div className="flex flex-wrap gap-3">
          <LinkButton href={`/${locale}/conditions`} size="lg">
            {dict.onboarding.existing.continue}
          </LinkButton>
          <LinkButton href={`/${locale}/start?again=1`} variant="ghost" size="lg">
            {dict.onboarding.existing.restart}
          </LinkButton>
        </div>
      </section>
    )
  }
  const t = { onboarding: dict.onboarding, interests: dict.interests, code: dict.code, common: dict.common, errors: dict.errors }
  return <OnboardingStepper locale={locale} t={t} />
}
