'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LOCALE_COOKIE } from '@/i18n/config'

/** Switches /ru/... <-> /kk/... on the same page and remembers the choice. */
export function LangSwitch({ current, label }: { current: 'kk' | 'ru'; label: string }) {
  const pathname = usePathname() ?? `/${current}`
  const other = current === 'ru' ? 'kk' : 'ru'
  const target = pathname.replace(/^\/(kk|ru)(?=\/|$)/, `/${other}`)
  return (
    <Link
      href={target}
      hrefLang={other}
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`
      }}
      className="pressable inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold"
    >
      {label}
    </Link>
  )
}
