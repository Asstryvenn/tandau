import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { getStaffRole, type StaffRole } from '@/server/auth'
import { listHypotheses, listInterviews, listTestSessions } from '@/server/repos/research'
import { surveyAnswers } from '@/server/repos/survey'
import { formatSeconds } from '@/lib/export/markdown'
import { METHOD_RU, OUTCOME_RU, SEGMENT_RU, STATUS_RU, TEST_TASKS } from '@/lib/research'
import { Skeleton } from '@/components/ui/Skeleton'
import { Notice } from '@/components/ui/Notice'
import {
  DeleteButton,
  ExportPanel,
  HypothesisEditor,
  HypothesisForm,
  InterviewForm,
  PlanHypothesesButton,
  TestSessionForm,
} from '@/components/admin/ResearchClient'

export const metadata: Metadata = { title: 'Журнал доказательств — Таңдау', robots: { index: false, follow: false } }

export default async function ResearchPage() {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-8" lang="ru">
      <Link className="text-sm underline underline-offset-2" href={`/${locale}/admin`}>
        ← Админка
      </Link>
      <h1 className="text-display">Журнал доказательств</h1>
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <Gate locale={locale} dict={dict} />
      </Suspense>
    </div>
  )
}

async function Gate({ locale, dict }: { locale: string; dict: Dictionary }) {
  const role = await getStaffRole()
  if (!role)
    return (
      <p>
        Нужен вход: <Link className="underline" href={`/${locale}/admin`}>админка</Link>.
      </p>
    )
  return <Log role={role} locale={locale} errors={dict.errors} />
}

const TEST = <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-bold text-warn">ТЕСТ</span>
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Etc/GMT-5' })
const ruDate = (iso: string) => iso.split('-').reverse().join('.')

async function Log({ role, locale, errors }: { role: StaffRole; locale: string; errors: Dictionary['errors'] }) {
  const actor = { role }
  const [interviews, hypotheses, sessions, survey] = await Promise.all([
    listInterviews(actor),
    listHypotheses(actor),
    listTestSessions(actor),
    surveyAnswers(role === 'demo'),
  ])
  const admin = role === 'admin'
  const sus = sessions.flatMap((s) => (s.sus === null ? [] : [s.sus]))
  return (
    <div className="space-y-12">
      <Notice>
        {admin
          ? 'Только то, что было на самом деле: без имён, телефонов и придуманных цитат. Выгрузка для README берёт только реальные записи.'
          : 'Демо-вход: видны только тестовые записи жюри. Попробуйте режим тестирования — запись будет тестовой и удалится кнопкой «Сбросить».'}
      </Notice>

      <section className="space-y-4" aria-labelledby="r-tests">
        <h2 id="r-tests" className="text-title">
          Юзабилити-тесты · {sessions.length}
          {sus.length ? ` · SUS в среднем ${(sus.reduce((a, b) => a + b, 0) / sus.length).toFixed(1).replace('.', ',')}` : ''}
        </h2>
        <ul className="divide-y divide-line border-y border-line" data-testid="test-sessions">
          {sessions.map((s) => (
            <li key={s.id} className="space-y-2 py-4">
              <p className="font-semibold">
                {s.label} · {s.age ?? '—'} · {s.role} · раунд {s.round} {s.is_demo ? TEST : null}
              </p>
              <ul className="text-sm">
                {TEST_TASKS.map((t) => {
                  const r = s.results.find((x) => x.task_key === t.key)
                  return (
                    <li key={t.key}>
                      {t.ru} — {r ? `${OUTCOME_RU[r.outcome]}, ${formatSeconds(r.seconds)}${r.obstacles ? `; мешало: ${r.obstacles}` : ''}` : 'ещё нет'}
                    </li>
                  )
                })}
              </ul>
              <p className="text-sm">SUS: {s.sus === null ? 'ещё нет' : String(s.sus).replace('.', ',')}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Link className="font-semibold underline underline-offset-2" href={`/${locale}/admin/research/test/${s.id}`}>
                  {s.results.length < TEST_TASKS.length || s.sus === null ? 'Продолжить тест' : 'Открыть'}
                </Link>
                <DeleteButton url={`/api/admin/research/sessions/${s.id}`} confirm={`Удалить тест ${s.label}?`} errors={errors} />
              </div>
            </li>
          ))}
        </ul>
        <h3 className="font-semibold">Новый тест: 3 задачи и опросник SUS</h3>
        <TestSessionForm errors={errors} locale={locale} />
      </section>

      <section className="space-y-4" aria-labelledby="r-hyp">
        <h2 id="r-hyp" className="text-title">Гипотезы · {hypotheses.length}</h2>
        {admin ? <PlanHypothesesButton errors={errors} /> : null}
        <ul className="divide-y divide-line border-y border-line">
          {hypotheses.map((h) => (
            <li key={h.id} className="py-4">
              <details>
                <summary className="cursor-pointer font-semibold">
                  {h.statement} — <span className="text-muted">{STATUS_RU[h.status]}</span> {h.is_demo ? TEST : null}
                </summary>
                <div className="pt-3">{admin ? <HypothesisEditor h={h} errors={errors} /> : null}</div>
              </details>
            </li>
          ))}
        </ul>
        {admin ? <HypothesisForm errors={errors} /> : null}
      </section>

      <section className="space-y-4" aria-labelledby="r-int">
        <h2 id="r-int" className="text-title">Интервью · {interviews.length}</h2>
        <ul className="divide-y divide-line border-y border-line">
          {interviews.map((i) => (
            <li key={i.id} className="space-y-1 py-4">
              <p className="text-sm text-muted">
                {ruDate(i.held_on)} · {SEGMENT_RU[i.segment as keyof typeof SEGMENT_RU]} · {i.who} · {METHOD_RU[i.method]}
              </p>
              <blockquote className="border-l-4 border-line pl-3">{i.quote}</blockquote>
              {i.insight ? <p className="text-sm">Поняли: {i.insight}</p> : null}
              {i.product_change ? <p className="text-sm">Изменили: {i.product_change}</p> : null}
              {admin ? <DeleteButton url={`/api/admin/research/interviews/${i.id}`} confirm="Удалить интервью?" errors={errors} /> : null}
            </li>
          ))}
        </ul>
        {admin ? <InterviewForm errors={errors} today={day.format(new Date())} /> : <p className="text-sm text-muted">Интервью добавляет только команда.</p>}
      </section>

      <section className="space-y-4" aria-labelledby="r-survey">
        <h2 id="r-survey" className="text-title">Анонимный опрос · {survey.length} {admin ? '' : '(тестовые ответы)'}</h2>
        <p className="text-sm">
          Ссылка для школьников:{' '}
          <Link className="underline" href="/ru/survey">
            /ru/survey
          </Link>{' '}
          ·{' '}
          <Link className="underline" href="/kk/survey">
            /kk/survey
          </Link>
          . Ответы с телефона, где выполнен вход команды или жюри, сохраняются как тестовые.
        </p>
      </section>

      <section className="space-y-4" aria-labelledby="r-export">
        <h2 id="r-export" className="text-title">Выгрузка для README</h2>
        <ExportPanel />
      </section>
    </div>
  )
}
