'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { LOCALE_COOKIE } from '@/i18n/config'

type Props = { current: 'kk' | 'ru'; label: string }

function otherLocale(current: Props['current']) {
  return current === 'ru' ? 'kk' : 'ru'
}

/** The link itself. Used as-is for the Suspense fallback (leads to the other language's home). */
export function LangLink({ current, label, href }: Props & { href?: string }) {
  const other = otherLocale(current)
  return (
    <Link
      href={href ?? `/${other}`}
      hrefLang={other}
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`
      }}
      aria-label={label}
      className="pressable inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-surface p-1 text-sm font-bold"
    >
      <span className={current === 'kk' ? 'rounded-full bg-ink px-3 py-1.5 text-bg' : 'px-3 py-1.5 text-muted'}>ҚАЗ</span>
      <span className={current === 'ru' ? 'rounded-full bg-ink px-3 py-1.5 text-bg' : 'px-3 py-1.5 text-muted'}>РУС</span>
    </Link>
  )
}

/** Same page in the other language. Reads the URL, so it sits inside <Suspense> on dynamic routes. */
export function LangSwitch(props: Props) {
  const pathname = usePathname() ?? `/${props.current}`
  const target = pathname.replace(/^\/(kk|ru)(?=\/|$)/, `/${otherLocale(props.current)}`)
  const query = useSearchParams()?.toString()
  return <LangLink {...props} href={query ? `${target}?${query}` : target} />
}
