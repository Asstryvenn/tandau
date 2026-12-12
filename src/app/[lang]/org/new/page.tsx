import { Suspense } from 'react'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { getOrgId } from '@/server/auth'
import { getOrgCabinet } from '@/server/repos/org'
import { LinkButton } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { NewOpportunityForm } from '@/components/org/OrgClient'

export const metadata = { robots: { index: false } }

export default async function NewSlotPage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <NewSlot locale={locale} dict={dict} />
    </Suspense>
  )
}

async function NewSlot({ locale, dict }: { locale: 'kk' | 'ru'; dict: Dictionary }) {
  const orgId = await getOrgId()
  const org = orgId ? await getOrgCabinet(orgId) : null
  if (!org)
    return (
      <div className="space-y-4">
        <p className="text-lg">{orgId ? dict.org.blocked : dict.org.needLogin}</p>
        <LinkButton href={`/${locale}/org`}>{dict.org.title}</LinkButton>
      </div>
    )
  return (
    <div className="space-y-6">
      <h1 className="text-display">{dict.org.form.title}</h1>
      <NewOpportunityForm
        locale={locale}
        allowedKinds={org.safeFormats}
        t={{ org: dict.org, errors: dict.errors, kinds: dict.kinds, interests: dict.interests, opps: dict.opps, common: dict.common }}
      />
    </div>
  )
}
