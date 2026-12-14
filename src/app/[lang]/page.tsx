import Link from 'next/link'
import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { LinkButton } from '@/components/ui/Button'
import { Guide, Mascot } from '@/components/features/Guide'

const TILES = [
  ['opps', '/opportunities'],
  ['map', '/opportunities/map'],
  ['calc', '/calc'],
  ['ladder', '/ladder'],
  ['discover', '/discover'],
  ['lesson', '/lesson'],
] as const

/** Bento layout: the main action is the big warm tile, the rest vary in color so the grid does not read as a flat checkerboard. */
const TILE_STYLE: Record<(typeof TILES)[number][0], string> = {
  opps: 'col-span-2 sm:row-span-2 bg-accent text-accent-ink border-accent',
  map: 'bg-go-soft border-go/40',
  calc: 'bg-surface border-line',
  ladder: 'bg-surface border-line',
  discover: 'bg-stay-soft border-stay/40',
  lesson: 'col-span-2 sm:col-span-4 bg-surface border-line',
}

export default async function HomePage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  const steps = [dict.home.steps.one, dict.home.steps.two, dict.home.steps.three]

  return (
    <div className="space-y-10">
      <Guide t={dict.guide} startHref={`/${locale}/start`} />
      <section className="grid items-center gap-6 sm:grid-cols-[1fr_auto]">
        <div className="space-y-5">
          <p className="text-eyebrow text-accent">{dict.home.eyebrow}</p>
          <h1 className="text-display">{dict.home.title}</h1>
          <p className="max-w-xl text-lg text-muted">{dict.home.lead}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <span data-tour="start" className="inline-flex rounded-full">
              <LinkButton href={`/${locale}/start`} size="lg">
                {dict.home.cta}
              </LinkButton>
            </span>
            <span className="text-sm font-semibold text-muted">{dict.home.ctaNote}</span>
          </div>
        </div>
        <Mascot className="hidden size-48 -rotate-6 sm:block lg:size-64" />
      </section>

      <section aria-labelledby="quick-title" className="space-y-3">
        <h2 id="quick-title" className="text-eyebrow text-muted">
          {dict.quick.title}
        </h2>
        <p className="text-lg font-semibold">{dict.quick.lead}</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TILES.map(([key, href]) => {
            const big = key === 'opps'
            return (
              <li key={key} data-tour={key} className={`rounded-card ${TILE_STYLE[key].split(' ').filter((c) => c.includes('span')).join(' ')}`}>
                <Link
                  href={`/${locale}${href}`}
                  className={`pressable flex h-full min-h-32 flex-col justify-between gap-3 rounded-card border p-4 sm:p-5 ${TILE_STYLE[key]
                    .split(' ')
                    .filter((c) => !c.includes('span'))
                    .join(' ')}`}
                >
                  <span className={big ? 'font-display text-2xl font-bold leading-tight sm:text-4xl' : 'font-display text-base font-semibold leading-tight sm:text-lg'}>
                    {dict.quick[key].title} <span aria-hidden="true">→</span>
                  </span>
                  <span className={big ? 'text-base font-medium sm:text-lg' : 'text-sm opacity-80'}>{dict.quick[key].text}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>


      <section aria-labelledby="safety-title" className="space-y-3 rounded-card border border-line bg-surface p-5">
        <h2 id="safety-title" className="font-display text-lg font-semibold">
          {dict.safety.title}
        </h2>
        <ul className="space-y-2">
          {dict.safety.items.map((item) => (
            <li key={item} className="flex gap-3">
              <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-stay" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{dict.safety.reportNote}</p>
        <Link href={`/${locale}/rules`} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4">
          {dict.safety.report}
        </Link>
      </section>

      <section id="how" aria-labelledby="how-title" className="space-y-5">
        <h2 id="how-title" className="text-title">
          {dict.home.stepsTitle}
        </h2>
        <ol className="path-steps">
          {steps.map((step, i) => (
            <li key={i} className="rise-in" style={{ ['--i' as string]: i + 1 }}>
              <h3 className="font-display text-lg font-semibold leading-snug">{step.title}</h3>
              <p className="mt-1 text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4 border-l-4 border-go pl-4">
        <p className="text-lg font-semibold">{dict.home.leaving}</p>
        <p className="text-sm text-muted">{dict.home.noAccount}</p>
      </section>

      <LinkButton href={`/${locale}/start`} size="lg" className="w-full sm:w-auto">
        {dict.home.cta}
      </LinkButton>
    </div>
  )
}
