import { Suspense } from 'react'
import { connection } from 'next/server'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import { getCurrentSession } from '@/server/session'
import { loadCalcData } from '@/server/repos/calc'
import { ASSUMPTIONS, calcStayOrGo, COST_ITEMS, INDUSTRIES, INTEREST_INDUSTRY, type Industry, type PlaceCalcData, type Range, type Side } from '@/lib/calc/calc'
import { HOME_PLACE } from '@/lib/calc/places'
import { COMPARISON_PLACES } from '@/lib/validation/calc'
import { LinkButton, buttonClass } from '@/components/ui/Button'
import { DataBadge } from '@/components/ui/DataBadge'
import { Notice } from '@/components/ui/Notice'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/components/ui/cn'

type Query = Promise<Record<string, string | string[] | undefined>>
type Away = (typeof COMPARISON_PLACES)[number]

export async function generateMetadata() {
  const dict = await getDictionary()
  return { title: `${dict.calc.metaTitle} — ${dict.brand.name}` }
}

/** F8: stay or go, in tenge. A plain GET form, so it works without JavaScript and the result has its own link. */
export default async function CalcPage({ searchParams }: PageProps<'/[lang]/calc'>) {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-display">{dict.calc.title}</h1>
        <p className="text-lg text-muted">{dict.calc.lead}</p>
      </header>
      <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
        <Calc query={searchParams} locale={locale} dict={dict} />
      </Suspense>
    </div>
  )
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

async function Calc({ query, locale, dict }: { query: Query; locale: 'kk' | 'ru'; dict: Dictionary }) {
  await connection()
  const q = await query
  const away: Away = COMPARISON_PLACES.find((p) => p === one(q.away)) ?? 'astana'
  let industry = INDUSTRIES.find((i) => i === one(q.industry))
  if (!industry) {
    const session = await getCurrentSession()
    industry = (session?.interests[0] && INTEREST_INDUSTRY[session.interests[0]]) || 'all'
  }
  const family = one(q.family) === '1'
  const [home, there] = await Promise.all([loadCalcData(HOME_PLACE, industry, locale), loadCalcData(away, industry, locale)])
  const raw = calcStayOrGo({ home, away: there, livesWithFamily: family })
  // The student's own monthly costs (clubs, phone, loan...): typed in or picked from quick amounts. Added to both sides equally.
  const extra = parseExtra(one(q.extraOwn)) || parseExtra(one(q.extra))
  const withExtra = (side: typeof raw.home) =>
    extra
      ? {
          ...side,
          costs: side.costs ? { min: side.costs.min + extra, max: side.costs.max + extra } : side.costs,
          leftover: side.leftover ? { min: side.leftover.min - extra, max: side.leftover.max - extra } : side.leftover,
        }
      : side
  const result = { home: withExtra(raw.home), away: withExtra(raw.away) }
  const c = dict.calc

  return (
    <div className="space-y-8">
      <CalcForm dict={dict} locale={locale} away={away} industry={industry} family={family} extra={extra} />
      <Notice>{c.notAdvice}</Notice>
      <div className="grid gap-4 sm:grid-cols-2" data-testid="calc-result">
        <SideCard tone="stay" title={c.stayTitle} side={result.home} data={home} dict={dict} />
        <SideCard tone="go" title={c.goTitle[away]} side={result.away} data={there} dict={dict} />
      </div>
      <p className="text-sm text-muted">{c.medianHint}</p>

      <details aria-labelledby="assumptions" className="group space-y-3 rounded-card border border-line p-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between">
          <h2 id="assumptions" className="font-display text-lg font-semibold">{c.assumptionsTitle}</h2>
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
        </summary>
        <ul className="list-disc space-y-2 pl-5">
          {c.assumptions.map((a) => (
            <li key={a}>
              {fill(a, {
                areaMin: ASSUMPTIONS.areaM2.min,
                areaMax: ASSUMPTIONS.areaM2.max,
                share: Math.round(ASSUMPTIONS.foodShareOfMinimum * 100),
                tripsMin: ASSUMPTIONS.tripsPerMonth.min,
                tripsMax: ASSUMPTIONS.tripsPerMonth.max,
              })}
            </li>
          ))}
        </ul>
      </details>

      <details aria-labelledby="sources" className="group space-y-4 rounded-card border border-line p-4">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between">
          <h2 id="sources" className="font-display text-lg font-semibold">{c.sourcesTitle}</h2>
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
        </summary>
        <Sources title={c.stayTitle} data={home} dict={dict} />
        <Sources title={c.goTitle[away]} data={there} dict={dict} />
      </details>

      <section className="space-y-3 rounded-3xl bg-surface p-5 shadow-card">
        <h2 className="text-title">{c.cta.title}</h2>
        <p>{c.cta.lead}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <LinkButton href={`/${locale}/opportunities`} size="lg">
            {c.cta.book}
          </LinkButton>
          <LinkButton href={`/${locale}/ladder`} variant="secondary" size="lg">
            {c.cta.ladder}
          </LinkButton>
        </div>
      </section>
    </div>
  )
}

const field = 'block min-h-12 w-full rounded-[var(--radius-field)] border-2 border-line bg-surface px-3 font-semibold focus:border-accent'

const QUICK_EXTRA = [0, 20_000, 50_000, 100_000] as const

function parseExtra(v: string | undefined): number {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 && n <= 2_000_000 ? n : 0
}

function CalcForm({ dict, locale, away, industry, family, extra }: { dict: Dictionary; locale: 'kk' | 'ru'; away: Away; industry: Industry; family: boolean; extra: number }) {
  const c = dict.calc
  return (
    <form method="get" action={`/${locale}/calc`} className="grid gap-4 rounded-3xl bg-surface p-5 shadow-card sm:grid-cols-2" data-testid="calc-form">
      <label className="space-y-2">
        <span className="block font-semibold">{c.form.away}</span>
        <select name="away" defaultValue={away} className={field}>
          {COMPARISON_PLACES.map((p) => (
            <option key={p} value={p}>
              {c.cities[p]}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-2">
        <span className="block font-semibold">{c.form.industry}</span>
        <select name="industry" defaultValue={industry} className={field}>
          {INDUSTRIES.map((i) => (
            <option key={i} value={i}>
              {c.industries[i]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-start gap-3 sm:col-span-2">
        <input type="checkbox" name="family" value="1" defaultChecked={family} className="mt-1 size-6 shrink-0 accent-[var(--color-accent)]" />
        <span className="font-medium">{c.form.family}</span>
      </label>
      <fieldset className="space-y-2 sm:col-span-2">
        <legend className="font-semibold">{c.form.extra}</legend>
        <div className="flex flex-wrap gap-2">
          {QUICK_EXTRA.map((v) => (
            <label key={v} className="cursor-pointer">
              <input type="radio" name="extra" value={v} defaultChecked={(QUICK_EXTRA as readonly number[]).includes(extra) ? extra === v : v === 0} className="peer sr-only" />
              <span className="inline-flex min-h-11 items-center rounded-full border-2 border-line px-4 font-semibold tabular-nums peer-checked:border-accent peer-checked:bg-accent-soft peer-focus-visible:outline-2">
                {v === 0 ? c.form.extraNone : `${new Intl.NumberFormat('ru-RU').format(v)} ₸`}
              </span>
            </label>
          ))}
        </div>
        <label className="block space-y-1">
          <span className="block text-sm text-muted">{c.form.extraOwn}</span>
          <input type="number" name="extraOwn" inputMode="numeric" min={0} max={2000000} step={1000} defaultValue={(QUICK_EXTRA as readonly number[]).includes(extra) ? undefined : extra} className={field} />
        </label>
      </fieldset>
      <button type="submit" className={buttonClass('primary', 'lg', 'sm:col-span-2')}>
        {c.form.submit}
      </button>
    </form>
  )
}

function moneyFormat(dict: Dictionary) {
  const nf = new Intl.NumberFormat('ru-RU')
  return (r: Range | null) =>
    r === null ? dict.calc.noData : r.min === r.max ? fill(dict.calc.moneyOne, { amount: nf.format(r.min) }) : fill(dict.calc.money, { min: nf.format(r.min), max: nf.format(r.max) })
}

function SideCard({ tone, title, side, data, dict }: { tone: 'stay' | 'go'; title: string; side: Side; data: PlaceCalcData; dict: Dictionary }) {
  const c = dict.calc
  const money = moneyFormat(dict)
  return (
    <section className={cn('flex flex-col gap-4 rounded-3xl p-5', tone === 'stay' ? 'bg-stay-soft' : 'bg-go-soft')} data-path={tone}>
      <h2 className={cn('font-display text-2xl font-bold leading-tight', tone === 'stay' ? 'text-stay' : 'text-go')}>{title}</h2>
      {side.hasDemo ? <DataBadge dict={dict} isDemo /> : null}
      <div className="space-y-1">
        <p className="text-sm font-semibold">{c.rows.leftover}</p>
        <p className={cn('font-display text-2xl font-bold tabular-nums sm:text-3xl', tone === 'stay' ? 'text-stay' : 'text-go')} data-testid={`leftover-${tone}`}>
          {money(side.leftover)}
        </p>
      </div>
      <dl className="space-y-3">
        <Row label={c.rows.median} value={money(side.income)} />
        {data.median ? <DataBadge dict={dict} isDemo={false} asOf={data.median.source.asOf} geoLevel={data.median.geo} source={data.median.source} /> : null}
      </dl>
      <details className="group rounded-field bg-bg/40">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between px-3 text-sm font-semibold">
          {c.breakdown}
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
        </summary>
        <dl className="space-y-3 px-3 pb-3">
          <Row label={c.rows.start} value={side.start ? money(side.start) : c.noStart} muted={!side.start} />
          {COST_ITEMS.map((i) => (
            <Row key={i} label={c.rows[i]} value={i === 'rent_1room' && side.rentSkipped ? c.rentSkipped : money(data.costs[i])} muted={i === 'rent_1room' && side.rentSkipped} />
          ))}
          <Row label={c.rows.costs} value={money(side.costs)} strong />
        </dl>
      </details>
      {side.leftoverBasis ? <p className="text-sm text-muted">{side.leftoverBasis === 'start' ? c.basisStart : c.basisMedian}</p> : null}
      {side.leftover && side.leftover.min < 0 ? <p className="text-sm">{c.negative}</p> : null}
    </section>
  )
}

function Row({ label, value, strong, muted, testId }: { label: string; value: string; strong?: boolean; muted?: boolean; testId?: string }) {
  return (
    <div className={cn('space-y-0.5', strong && 'border-t border-line pt-3')}>
      <dt className={cn('text-sm', strong ? 'font-semibold' : 'text-muted')}>{label}</dt>
      <dd className={cn('tabular-nums', strong ? 'text-xl font-bold' : 'font-semibold', muted && 'text-sm font-medium text-muted')} data-testid={testId}>
        {value}
      </dd>
    </div>
  )
}

function Sources({ title, data, dict }: { title: string; data: PlaceCalcData; dict: Dictionary }) {
  const c = dict.calc
  const lines = [
    ...(data.median ? [{ key: 'wage', label: c.sourceWage, isDemo: false, source: data.median.source, geo: data.median.geo, basis: null as string | null }] : []),
    ...(data.start ? [{ key: 'start', label: `${c.sourceStart}: ${data.start.role}`, isDemo: false, source: data.start.source, geo: 'city' as const, basis: null }] : []),
    ...COST_ITEMS.flatMap((i) => {
      const l = data.costs[i]
      return l ? [{ key: i, label: c.rows[i], isDemo: l.isDemo, source: l.source, geo: null, basis: l.basis }] : []
    }),
  ]
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      {lines.length ? (
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={l.key} className="space-y-1 text-sm">
              <span className="block font-medium">{l.label}</span>
              {l.basis ? <span className="block text-muted">{l.basis}</span> : null}
              <DataBadge dict={dict} isDemo={l.isDemo} asOf={l.source.asOf} geoLevel={l.geo} source={l.source} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{c.noData}</p>
      )}
    </div>
  )
}
