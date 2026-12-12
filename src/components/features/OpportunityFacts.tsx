import type { Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import { formatDuration, formatSlotTime } from '@/lib/format'

type Facts = {
  startsAt: Date | null
  durationMinutes: number
  locationText: string | null
  groupFormat: string
  hostName: string
  hostFirstName: string | null
  minAge?: number
}

/** When / how long / where / format / host: the same rows on the invitation, booking and parent pages. */
export function OpportunityFacts({ f, dict, locale }: { f: Facts; dict: Dictionary; locale: 'kk' | 'ru' }) {
  const rows: [string, string][] = [
    [dict.opp.when, f.startsAt ? formatSlotTime(f.startsAt, locale) : dict.opps.noDate],
    [dict.opp.duration, formatDuration(f.durationMinutes, locale)],
    [dict.opp.format, dict.opps.groupFormat[f.groupFormat as keyof Dictionary['opps']['groupFormat']] ?? f.groupFormat],
    [dict.opp.host, f.hostFirstName && f.hostFirstName !== f.hostName ? `${f.hostName} · ${f.hostFirstName}` : f.hostName],
  ]
  if (f.locationText) rows.splice(2, 0, [dict.opp.where, f.locationText])
  if (f.minAge) rows.push([dict.opp.age, fill(dict.opp.ageFrom, { n: f.minAge })])
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-sm text-muted">{k}</dt>
          <dd className="font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
