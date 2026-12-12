import Link from 'next/link'
import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { RestoreForm } from '@/components/features/RestoreForm'

export async function generateMetadata() {
  const dict = await getDictionary()
  return { title: `${dict.restore.title} — ${dict.brand.name}` }
}

export default async function RestorePage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-7">
      <h1 className="text-display">{dict.restore.title}</h1>
      <RestoreForm locale={locale} t={{ restore: dict.restore, errors: dict.errors }} />
      <p>
        <Link href={`/${locale}/start?again=1`} className="font-semibold text-accent underline underline-offset-4">
          {dict.restore.noCode}
        </Link>
      </p>
    </div>
  )
}
