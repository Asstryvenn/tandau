import type { Dictionary } from '@/i18n/dictionaries'

/** Turns an API error body { error: { messageKey: 'errors.x' } } into text in the user's language. */
export function apiErrorText(body: unknown, errors: Dictionary['errors']): string {
  const key = (body as { error?: { messageKey?: string } } | null)?.error?.messageKey?.replace(/^errors\./, '')
  return (key && key in errors ? errors[key as keyof typeof errors] : null) ?? errors.internal
}
