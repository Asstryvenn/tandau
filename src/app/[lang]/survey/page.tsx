import type { Metadata } from 'next'
import { getDictionary, getLocale } from '@/i18n/dictionaries'
import { SurveyForm } from '@/components/features/SurveyForm'

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary()
  return { title: dict.survey.title }
}

/** Anonymous mini-survey: no session needed, closed answers only. */
export default async function SurveyPage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-display">{dict.survey.title}</h1>
        <p className="text-lg text-muted">{dict.survey.lead}</p>
      </header>
      <SurveyForm locale={locale} t={{ survey: dict.survey, errors: dict.errors }} />
    </div>
  )
}
