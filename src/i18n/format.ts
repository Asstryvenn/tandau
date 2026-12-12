/** Replaces {name} placeholders: fill('Hi {name}', { name: 'Әлия' }) -> 'Hi Әлия'. */
export function fill(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  )
}

export type PluralForms = { one: string; few: string; many: string; other: string }

/**
 * Russian nouns change after numbers (1 приглашение, 2 приглашения, 5 приглашений);
 * Kazakh ones do not. Intl.PluralRules knows the rule for each language.
 */
export function plural(locale: 'kk' | 'ru', n: number, forms: PluralForms): string {
  const category = new Intl.PluralRules(locale).select(n)
  return category in forms ? forms[category as keyof PluralForms] : forms.other
}
