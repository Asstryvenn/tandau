import { connection } from 'next/server'
import type { Dictionary } from '@/i18n/dictionaries'
import { plural } from '@/i18n/format'
import { countOpenOpportunities } from '@/server/repos/opportunities'
import { CountUp } from '@/components/ui/CountUp'

/** "N open invitations in Temirtau": the product's headline metric. Read at request time. */
export async function OpenCounter({ dict, locale, placeId }: { dict: Dictionary; locale: 'kk' | 'ru'; placeId: string }) {
  await connection()
  let n: number
  try {
    n = await countOpenOpportunities(placeId)
  } catch (error) {
    console.error('counter failed', error)
    return null
  }
  if (n === 0) return <p className="font-medium">{dict.home.counterEmpty}</p>
  return (
    <div>
      <p className="flex items-baseline gap-3">
        <CountUp value={n} className="font-display text-5xl font-bold text-accent" />
        <span className="text-lg font-semibold">{plural(locale, n, dict.home.counter)}</span>
      </p>
      <p className="mt-1 text-sm text-muted">{dict.home.counterNote}</p>
    </div>
  )
}
