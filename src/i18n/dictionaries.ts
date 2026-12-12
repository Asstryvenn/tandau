import { lang } from 'next/root-params'
import { notFound } from 'next/navigation'
import { hasLocale, type Locale } from './config'
import type ru from './messages/ru.json'

export type Dictionary = typeof ru

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  ru: () => import('./messages/ru.json').then((m) => m.default),
  kk: () => import('./messages/kk.json').then((m) => m.default),
}

/** Locale of the current request, taken from the /[lang] root segment. */
export async function getLocale(): Promise<Locale> {
  const value = await lang()
  if (!value || !hasLocale(value)) notFound()
  return value
}

export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()]()
}
