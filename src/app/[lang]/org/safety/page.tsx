import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { PrintButton } from '@/components/org/PrintButton'

const LABOR_CODE = { ru: 'https://adilet.zan.kz/rus/docs/K1500000414', kk: 'https://adilet.zan.kz/kaz/docs/K1500000414' }

/** Printable rules for the host. Static: the same for every organization. */
export default async function SafetyPage() {
  const locale = await getLocale()
  const s = (await getDictionary()).org.safety
  return (
    <article className="space-y-8 print:space-y-4">
      <header className="space-y-3">
        <h1 className="text-display">{s.title}</h1>
        <p className="text-lg text-muted">{s.lead}</p>
        <PrintButton label={s.print} />
      </header>
      {s.blocks.map((b, i) => (
        <section key={b.title} className="space-y-2 break-inside-avoid">
          <h2 className="text-xl font-bold">
            {i + 1}. {b.title}
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            {b.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="space-y-2 border-l-4 border-stay pl-4 break-inside-avoid">
        <h2 className="text-xl font-bold">{s.lawTitle}</h2>
        <p>{s.law}</p>
        <a className="font-semibold underline underline-offset-2" href={LABOR_CODE[locale]} rel="noopener" target="_blank">
          {s.lawLink}
        </a>
        <p className="hidden text-sm print:block">{LABOR_CODE[locale]}</p>
      </section>
    </article>
  )
}
