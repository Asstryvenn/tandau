import { connection } from 'next/server'
import type { Dictionary } from '@/i18n/dictionaries'
import { countOpenOpportunities } from '@/server/repos/opportunities'
import { CountUp } from '@/components/ui/CountUp'

/** "N opportunities open in Temirtau": the product's headline metric. Read at request time. */
export async function OpenCounter({ dict, placeId }: { dict: Dictionary; placeId: string }) {
  await connection()
  let n: number
  try {
    n = await countOpenOpportunities(placeId)
  } catch (error) {
    console.error('counter failed', error)
    return null
  }
  if (n === 0) return <p className="text-muted">{dict.home.counterEmpty}</p>
  return (
    <p className="flex items-baseline gap-3">
      <CountUp value={n} className="font-[family-name:var(--font-display)] text-5xl font-bold text-accent" />
      <span className="font-semibold">{dict.home.counter}</span>
    </p>
  )
}
