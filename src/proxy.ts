import { NextResponse, type NextRequest } from 'next/server'
import { hasLocale, localeFromAcceptLanguage, LOCALE_COOKIE } from './i18n/config'

/** Every page lives under /kk or /ru. Requests without a locale are redirected. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const first = pathname.split('/')[1] ?? ''
  if (hasLocale(first)) return NextResponse.next()

  const saved = request.cookies.get(LOCALE_COOKIE)?.value
  const locale = saved && hasLocale(saved) ? saved : localeFromAcceptLanguage(request.headers.get('accept-language'))
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`
  return NextResponse.redirect(url)
}

export const config = {
  // Skip API routes, Next internals and files with an extension (icons, sw.js, fonts).
  matcher: ['/((?!api|_next|.*\\.[\\w]+$).*)'],
}
