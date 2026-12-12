import { Suspense } from 'react'
import { connection } from 'next/server'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import { getParentView } from '@/server/repos/bookings'
import { DataBadge } from '@/components/ui/DataBadge'
import { Notice } from '@/components/ui/Notice'
import { Pass } from '@/components/ui/Pass'
import { Skeleton } from '@/components/ui/Skeleton'
import { OpportunityFacts } from '@/components/features/OpportunityFacts'
import { ComplaintForm, ParentAck } from '@/components/features/BookingClient'

// A private link: never indexed, never sent as a referrer.
export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' as const }

export default async function ParentPage({ params }: PageProps<'/[lang]/p/[token]'>) {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-6">
      <h1 className="text-display">{dict.parent.title}</h1>
      <p className="text-lg text-muted">{dict.parent.lead}</p>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ParentCard token={params.then((p) => p.token)} locale={locale} dict={dict} />
      </Suspense>
    </div>
  )
}

async function ParentCard({ token, locale, dict }: { token: Promise<string>; locale: 'kk' | 'ru'; dict: Dictionary }) {
  await connection()
  const value = await token
  const view = await getParentView(value, locale)
  if (view === null) return <Notice tone="error">{dict.parent.notFound}</Notice>
  if (view === 'expired') return <Notice tone="error">{dict.parent.expired}</Notice>
  return (
    <div className="space-y-8">
      <Pass stub={<p className="font-semibold">{dict.booking.status[view.status]}</p>}>
        <div className="space-y-4">
          <p className="text-eyebrow text-accent">{dict.kinds[view.kind as keyof Dictionary['kinds']]}</p>
          <p className="font-display text-2xl font-bold leading-tight">{view.title}</p>
          {view.isDemo ? <DataBadge dict={dict} isDemo /> : null}
          {view.nickname ? <p>{fill(dict.parent.child, { nick: view.nickname })}</p> : null}
          <OpportunityFacts f={view} dict={dict} locale={locale} />
          {view.hostVerified ? <p className="text-sm font-semibold text-stay">{dict.parent.hostVerified}</p> : null}
        </div>
      </Pass>

      <ParentAck token={value} already={view.parentAckAt !== null} t={{ parent: dict.parent, errors: dict.errors }} />

      <section aria-labelledby="rules" className="space-y-3 border-l-4 border-stay pl-4">
        <h2 id="rules" className="text-title">{dict.parent.rulesTitle}</h2>
        <ul className="list-disc space-y-1 pl-5">
          {dict.parent.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        {view.complaintChannel ? <p className="text-sm text-muted">{fill(dict.opp.complaintChannel, { channel: view.complaintChannel })}</p> : null}
      </section>

      <ComplaintForm targetType="opportunity" targetId={view.opportunityId} t={{ complaint: dict.complaint, errors: dict.errors }} />
    </div>
  )
}
