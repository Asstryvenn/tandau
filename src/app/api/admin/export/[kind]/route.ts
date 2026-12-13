import { type NextRequest } from 'next/server'
import { handle, HttpError } from '@/server/http'
import { requireActor, type StaffRole } from '@/server/auth'
import { listHypotheses, listInterviews, listTestSessions, testRows } from '@/server/repos/research'
import { surveyAnswers } from '@/server/repos/survey'
import { hypothesesTable, interviewsTable, testsTable } from '@/lib/export/markdown'
import { summarizeSurvey, surveySummaryMarkdown } from '@/lib/survey'

const DEMO_NOTE = '> ТЕСТОВЫЕ ДАННЫЕ: выгрузка из демо-входа, только записи жюри. В README не вставлять.\n\n'

/**
 * Markdown for the README (Appendix C). The admin gets real rows only; the demo role gets its own test rows, marked.
 * Survey: `?method=` is how the team recruited respondents (they know it, the data does not).
 */
export const GET = handle(async (request: NextRequest, ctx: RouteContext<'/api/admin/export/[kind]'>) => {
  const actor = (await requireActor(request, ['admin', 'demo'])) as { role: StaffRole }
  const { kind } = await ctx.params
  let body: string
  if (kind === 'interviews') body = interviewsTable(await listInterviews(actor, true))
  else if (kind === 'hypotheses') body = hypothesesTable(await listHypotheses(actor, true))
  else if (kind === 'tests') {
    const sessions = await listTestSessions(actor, true)
    const sus = sessions.flatMap((s) => (s.sus === null ? [] : [s.sus]))
    const mean = sus.length ? (sus.reduce((a, b) => a + b, 0) / sus.length).toFixed(1).replace('.', ',') : null
    body =
      testsTable(testRows(sessions)) +
      `\n\nSUS: ${mean === null ? 'ещё нет ответов' : `среднее ${mean} из 100 (ответов: ${sus.length})`}.`
  } else if (kind === 'survey') {
    const method = request.nextUrl.searchParams.get('method')?.trim().slice(0, 300) || 'не указан'
    body = surveySummaryMarkdown(summarizeSurvey(await surveyAnswers(actor.role === 'demo')), method)
  } else throw new HttpError(404, 'not_found')
  return new Response((actor.role === 'demo' ? DEMO_NOTE : '') + body + '\n', {
    headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'no-store' },
  })
})
