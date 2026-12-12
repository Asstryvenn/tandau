import { Suspense } from 'react'
import { connection } from 'next/server'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import { checkOrgLoginToken } from '@/server/repos/org'
import { Skeleton } from '@/components/ui/Skeleton'
import { OrgLoginButton } from '@/components/org/OrgClient'

export const metadata = { robots: { index: false }, referrer: 'no-referrer' as const }

/** Opening the link only shows a button: messenger link previews must not sign anyone in. */
export default async function OrgLoginPage({ params }: PageProps<'/[lang]/org/login/[token]'>) {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <Suspense fallback={<Skeleton className="h-48 w-full" />}>
      <Login token={params.then((p) => p.token)} locale={locale} dict={dict} />
    </Suspense>
  )
}

async function Login({ token, locale, dict }: { token: Promise<string>; locale: 'kk' | 'ru'; dict: Dictionary }) {
  await connection()
  const value = await token
  const found = await checkOrgLoginToken(value)
  if (found === 'expired' || !found)
    return (
      <div className="space-y-4">
        <h1 className="text-display">{dict.org.title}</h1>
        <p className="text-lg" data-testid="org-login-problem">{found === 'expired' ? dict.org.loginExpired : dict.org.loginUnknown}</p>
      </div>
    )
  return (
    <div className="space-y-5">
      <h1 className="text-display">{fill(dict.org.loginTitle, { name: found.name })}</h1>
      <p className="text-lg">{dict.org.loginText}</p>
      <OrgLoginButton token={value} locale={locale} t={{ org: dict.org, errors: dict.errors }} />
    </div>
  )
}
