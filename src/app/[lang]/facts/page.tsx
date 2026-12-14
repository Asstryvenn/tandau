import { Suspense } from 'react'
import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { Skeleton } from '@/components/ui/Skeleton'
import { FactsList } from '@/components/features/FactsList'

export async function generateMetadata() {
  const dict = await getDictionary()
  return { title: `${dict.home.factsTitle} — ${dict.brand.name}` }
}

/** Checked numbers about Temirtau, each with a source. Moved off the home page so a student gets to actions first. */
export default async function FactsPage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <section aria-labelledby="facts-title" className="space-y-3">
      <h1 id="facts-title" className="text-display">
        {dict.home.factsTitle}
      </h1>
      <p className="text-sm text-muted">{dict.home.factsNote}</p>
      <Suspense fallback={<Skeleton className="h-48 w-full" />}>
        <FactsList dict={dict} locale={locale} placeId="temirtau" />
      </Suspense>
    </section>
  )
}
