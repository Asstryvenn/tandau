import type { Metadata } from 'next'
import Link from 'next/link'
import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { RetryButton } from '@/components/shell/RetryButton'

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary()
  return { title: dict.offline.title, robots: { index: false } }
}

/** Shown by the service worker when there is no network and no saved copy of the page. Static: no database. */
export default async function OfflinePage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  const t = dict.offline
  const links = [
    [`/${locale}`, t.links.home],
    [`/${locale}/opportunities`, t.links.opportunities],
    [`/${locale}/rules`, t.links.rules],
  ] as const
  return (
    <div className="space-y-6" data-testid="offline-page">
      <h1 className="text-display">{t.title}</h1>
      <p className="text-lg">{t.text}</p>
      <ul className="space-y-2">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2" href={href}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <RetryButton label={t.retry} />
    </div>
  )
}
