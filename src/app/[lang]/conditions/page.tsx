import { Suspense } from 'react'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { getCurrentSession } from '@/server/session'
import { getConditions } from '@/server/repos/conditions'
import { interestNames } from '@/lib/match/text'
import { Skeleton } from '@/components/ui/Skeleton'
import { NeedSession } from '@/components/features/NeedSession'
import { ConditionsForm } from '@/components/features/ConditionsForm'

export async function generateMetadata() {
  const dict = await getDictionary()
  return { title: `${dict.conditions.items.field.title} — ${dict.brand.name}`, robots: { index: false } }
}

export default async function ConditionsPage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-6">
      <h1 className="text-display">{dict.conditions.title}</h1>
      <p className="text-lg text-muted">{dict.conditions.lead}</p>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ConditionsGate locale={locale} dict={dict} />
      </Suspense>
    </div>
  )
}

async function ConditionsGate({ locale, dict }: { locale: 'kk' | 'ru'; dict: Dictionary }) {
  const session = await getCurrentSession()
  if (!session) return <NeedSession locale={locale} dict={dict} />
  const initial = await getConditions(session.id)
  return (
    <ConditionsForm
      locale={locale}
      t={{ conditions: dict.conditions, errors: dict.errors }}
      fields={interestNames(session.interests, dict)}
      initial={initial}
    />
  )
}
