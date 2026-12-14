import Link from 'next/link'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import { getCurrentSession } from '@/server/session'
import { pageSeesDemo } from '@/server/viewer'
import { getConditions } from '@/server/repos/conditions'
import { loadPlaceSnapshot } from '@/server/repos/place-snapshot'
import { matchConditions } from '@/lib/match/match'
import { interestNames, reasonText } from '@/lib/match/text'
import type { TodayPick, Verdict } from '@/lib/match/types'
import { LinkButton } from '@/components/ui/Button'
import { DataBadge } from '@/components/ui/DataBadge'
import { Pass } from '@/components/ui/Pass'
import { Skeleton } from '@/components/ui/Skeleton'
import { Skyline } from '@/components/ui/Skyline'
import { cn } from '@/components/ui/cn'
import { NeedSession } from '@/components/features/NeedSession'

export async function generateMetadata() {
  const dict = await getDictionary()
  return { title: `${dict.result.title} — ${dict.brand.name}`, robots: { index: false } }
}

export default async function ResultPage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-8">
      <h1 className="text-display">{dict.result.title}</h1>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Result locale={locale} dict={dict} />
      </Suspense>
    </div>
  )
}

const STATUS_STYLE: Record<Verdict['status'], string> = {
  have: 'bg-stay-soft text-stay',
  missing: 'bg-surface-2 text-ink',
  unknown: 'bg-warn-soft text-warn',
}

/** Where each condition card leads: a real page where the student can act on it (apply, count, explore). */
const NEXT_STEP: Record<Verdict['conditionId'], { href: string; label: 'opps' | 'calc' | 'ladder' | 'map' }> = {
  field: { href: '/opportunities', label: 'opps' },
  salary_from: { href: '/calc', label: 'calc' },
  try_first: { href: '/opportunities', label: 'opps' },
  mentor: { href: '/opportunities', label: 'opps' },
  study_nearby: { href: '/ladder', label: 'ladder' },
  housing: { href: '/calc', label: 'calc' },
  community: { href: '/opportunities/map', label: 'map' },
}

/** Each condition is a card; the left edge repeats its status color so the list reads at a glance. */
const CARD_EDGE: Record<Verdict['status'], string> = {
  have: 'border-l-stay',
  missing: 'border-l-muted',
  unknown: 'border-l-warn',
}

async function Result({ locale, dict }: { locale: 'kk' | 'ru'; dict: Dictionary }) {
  // Compares with today's date: always at request time.
  await connection()
  const session = await getCurrentSession()
  if (!session) return <NeedSession locale={locale} dict={dict} />
  const conditions = await getConditions(session.id)
  if (conditions.length === 0) redirect(`/${locale}/conditions`)
  const data = await loadPlaceSnapshot(session.placeId, locale, { showDemo: await pageSeesDemo(session) })
  const { verdicts, coverage, today } = matchConditions({ conditions, interests: session.interests, data, now: new Date() })

  return (
    <div className="space-y-10">
      <Pass
        className="rise-in"
        stub={
          <section aria-labelledby="today-title" className="space-y-3">
            <h2 id="today-title" className="text-eyebrow text-accent">
              {dict.result.todayTitle}
            </h2>
            {today.length ? (
              <>
                <p className="text-sm text-muted">{dict.result.todayLead}</p>
                <ol className="space-y-3">
                  {today.map((pick) => (
                    <TodayItem key={pick.opportunityId} pick={pick} dict={dict} locale={locale} />
                  ))}
                </ol>
              </>
            ) : (
              <p className="font-medium">{dict.result.todayEmpty}</p>
            )}
          </section>
        }
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_minmax(0,18rem)] sm:items-end">
          <div data-testid="coverage">
            <p className="font-display text-5xl font-bold tabular-nums text-accent">
              {fill(dict.result.coverage, { have: coverage.have, total: coverage.total })}
            </p>
            <p className="text-lg font-semibold">{dict.result.coverageText}</p>
            <p className="mt-1 text-sm text-muted">{fill(dict.result.weighted, { pct: Math.round(coverage.weighted * 100) })}</p>
          </div>
          <Skyline className="h-14 w-full sm:h-20" />
        </div>
      </Pass>

      <ul className="space-y-3">
        {verdicts.map((v) => (
          <li
            key={v.conditionId}
            className={cn('space-y-3 rounded-card border border-l-4 border-line bg-surface p-4 sm:p-5', CARD_EDGE[v.status])}
            data-testid={`verdict-${v.conditionId}`}
            data-status={v.status}
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide', STATUS_STYLE[v.status])}>
                {dict.result.status[v.status]}
              </span>
              <span className="text-xs font-semibold text-muted">{dict.conditions.importance[String(v.importance) as '1' | '2' | '3']}</span>
            </div>
            <h2 className="font-display text-lg font-semibold leading-snug">{dict.conditions.items[v.conditionId].title}</h2>
            <p className="leading-relaxed">{reasonText(v.reason, dict)}</p>
            {v.evidence.length ? (
              <div className="space-y-1 rounded-field bg-surface-2 p-3">
                <p className="text-xs font-semibold text-muted">{dict.result.evidence}</p>
                <ul className="space-y-1 text-sm">
                  {v.evidence.map((e) => (
                    <li key={`${e.kind}-${e.id}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {e.title !== e.source?.name ? <span className="font-medium">{e.title}</span> : null}
                      <DataBadge dict={dict} isDemo={e.isDemo} asOf={e.source?.asOf} source={e.source ?? null} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Link
              href={`/${locale}${NEXT_STEP[v.conditionId].href}`}
              className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-accent-ink"
            >
              {NEXT_STEP[v.conditionId].label === 'opps' ? dict.opps.all : dict.footer[NEXT_STEP[v.conditionId].label as 'calc' | 'ladder' | 'map']}
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>

      <section className="space-y-4 border-l-4 border-go pl-4">
        <p className="font-semibold">{dict.result.leaving}</p>
        <LinkButton href={`/${locale}/path`} variant="secondary">
          {dict.path.title}
        </LinkButton>
      </section>
      <div className="flex flex-wrap gap-3">
        <LinkButton href={`/${locale}/opportunities`} size="lg">
          {dict.opps.all}
        </LinkButton>
        <LinkButton href={`/${locale}/conditions`} variant="secondary" size="lg">
          {dict.result.edit}
        </LinkButton>
      </div>
    </div>
  )
}

function TodayItem({ pick, dict, locale }: { pick: TodayPick; dict: Dictionary; locale: 'kk' | 'ru' }) {
  const days = pick.reasons.find((x) => x.key === 'today_soon')?.params.days
  const tags = pick.reasons.find((x) => x.key === 'today_tags')?.params.tags
  const when =
    days !== undefined
      ? fill(dict.result.todaySoon, { days })
      : pick.startsAt
        ? new Intl.DateTimeFormat(locale === 'kk' ? 'kk-KZ' : 'ru-RU', { timeZone: 'Etc/GMT-5', day: 'numeric', month: 'long' }).format(pick.startsAt)
        : dict.result.todayNoDate
  const parts = [pick.hostName, when, typeof tags === 'string' ? interestNames(tags.split(','), dict) : null].filter(Boolean)
  return (
    <li data-testid="today-pick">
      <Link href={`/${locale}/o/${pick.opportunityId}`} className="pressable block space-y-1 rounded-xl py-1">
        <span className="block font-semibold leading-snug underline decoration-accent decoration-2 underline-offset-4">{pick.title}</span>
        <span className="block text-sm text-muted">{parts.join(' · ')}</span>
        {pick.isDemo ? <DataBadge dict={dict} isDemo /> : null}
      </Link>
    </li>
  )
}
