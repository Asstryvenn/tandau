import { connection } from 'next/server'
import type { Dictionary } from '@/i18n/dictionaries'
import { listFacts } from '@/server/repos/facts'
import { DataBadge } from '@/components/ui/DataBadge'

/** Checked numbers about the place, each with its period, territory and a link to the source. */
export async function FactsList({ dict, locale, placeId }: { dict: Dictionary; locale: 'kk' | 'ru'; placeId: string }) {
  await connection()
  let facts
  try {
    facts = await listFacts(placeId, locale)
  } catch (error) {
    console.error('facts failed', error)
    return null
  }
  if (facts.length === 0) return null
  return (
    <ul className="divide-y divide-line border-y border-line">
      {facts.map((fact) => (
        <li key={fact.key} className="grid gap-x-5 gap-y-2 py-4 sm:grid-cols-[8rem_1fr]">
          <p className="font-display text-3xl font-bold tabular-nums leading-none">{fact.value_text}</p>
          <div className="space-y-2">
            <p className="font-medium leading-snug">{fact.measure}</p>
            <p className="text-sm text-muted">
              {fact.geo} · {fact.period}
            </p>
            {fact.caveat ? <p className="text-sm text-muted">{fact.caveat}</p> : null}
            <DataBadge dict={dict} isDemo={fact.is_demo} source={{ name: fact.source_name, url: fact.source_url }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
