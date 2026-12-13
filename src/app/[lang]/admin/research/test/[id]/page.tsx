import { Suspense } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { z } from 'zod'
import { getDictionary, getLocale, type Dictionary } from '@/i18n/dictionaries'
import { getStaffRole } from '@/server/auth'
import { getTestSession } from '@/server/repos/research'
import { Skeleton } from '@/components/ui/Skeleton'
import { TestRunner } from '@/components/admin/TestRunner'

export const metadata: Metadata = { title: 'Режим тестирования — Таңдау', robots: { index: false, follow: false } }

export default async function TestPage({ params }: PageProps<'/[lang]/admin/research/test/[id]'>) {
  const locale = await getLocale()
  const dict = await getDictionary()
  return (
    <div className="space-y-6">
      <Link className="text-sm underline underline-offset-2" href={`/${locale}/admin/research`} lang="ru">
        ← Журнал доказательств
      </Link>
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <Runner id={params.then((p) => p.id)} locale={locale} dict={dict} />
      </Suspense>
    </div>
  )
}

async function Runner({ id, locale, dict }: { id: Promise<string>; locale: string; dict: Dictionary }) {
  const role = await getStaffRole()
  const sessionId = await id
  if (!role) return <p lang="ru">Нужен вход в админку.</p>
  const session = z.uuid().safeParse(sessionId).success ? await getTestSession({ role }, sessionId) : null
  if (!session) return <p lang="ru">Такого теста нет (или он не тестовый, а вы вошли как жюри).</p>
  return (
    <TestRunner
      sessionId={session.id}
      label={session.label}
      done={session.results.map((r) => r.task_key)}
      susDone={session.sus}
      locale={locale}
      errors={dict.errors}
    />
  )
}
