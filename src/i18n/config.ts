export const locales = ['kk', 'ru'] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = 'ru'
export const LOCALE_COOKIE = 'NEXT_LOCALE'

export function hasLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value)
}

/** Picks kk if the browser asks for Kazakh, otherwise ru. */
export function localeFromAcceptLanguage(header: string | null): Locale {
  if (!header) return defaultLocale
  const wanted = header
    .split(',')
    .map((part) => part.split(';')[0].trim().toLowerCase().slice(0, 2))
  for (const code of wanted) if (hasLocale(code)) return code
  return defaultLocale
}
