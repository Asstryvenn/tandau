import type { Dictionary } from '@/i18n/dictionaries'
import { LinkButton } from '@/components/ui/Button'

/** Shown on personal pages when this device has no answers yet. */
export function NeedSession({ locale, dict }: { locale: 'kk' | 'ru'; dict: Dictionary }) {
  return (
    <section className="space-y-4">
      <p className="text-lg font-semibold">{dict.conditions.noSession}</p>
      <div className="flex flex-wrap gap-3">
        <LinkButton href={`/${locale}/start`} size="lg">
          {dict.conditions.start}
        </LinkButton>
        <LinkButton href={`/${locale}/restore`} variant="ghost" size="lg">
          {dict.onboarding.haveCode}
        </LinkButton>
      </div>
    </section>
  )
}
