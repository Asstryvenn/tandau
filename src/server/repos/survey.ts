import 'server-only'
import { db } from '@/server/db'
import { SURVEY_KEY, surveySchema, type SurveyAnswer } from '@/lib/survey'

const ACTIVE_PLACE = 'temirtau'

/** Answers from staff (team testing, jury) are kept as test data and never counted. */
export async function saveSurvey(a: SurveyAnswer, isDemo: boolean): Promise<void> {
  const { ageBand, ...answers } = a
  await db()`
    insert into survey_responses (survey_key, place_id, age_band, answers, is_demo)
    values (${SURVEY_KEY}, ${ACTIVE_PLACE}, ${ageBand}, ${db().json(answers)}, ${isDemo})`
}

export async function surveyAnswers(isDemo: boolean): Promise<SurveyAnswer[]> {
  const rows = await db()<{ age_band: string; answers: Record<string, unknown> }[]>`
    select age_band, answers from survey_responses
    where survey_key = ${SURVEY_KEY} and place_id = ${ACTIVE_PLACE} and is_demo = ${isDemo}
    order by created_at`
  // Stored answers were validated on the way in; re-checking keeps a hand-edited row from breaking the summary.
  return rows.flatMap((r) => {
    const parsed = surveySchema.safeParse({ ageBand: r.age_band, ...r.answers })
    return parsed.success ? [parsed.data] : []
  })
}
