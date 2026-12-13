// No zod here: the survey form imports these in the browser, the schema stays on the server.
/**
 * Anonymous mini-survey for students (key v1). Only closed answers: no free text, so no names or phones can get in.
 * Questions check the team's hypotheses: whom a student knows, what stops them, whether a day at work appeals.
 */
export const SURVEY_KEY = 'v1'

export const SURVEY_OPTIONS = {
  ageBand: ['12-13', '14-15', '16-17', '18+'],
  plan5: ['here', 'kz_city', 'abroad', 'unknown'],
  contacts: ['0', '1', '2-3', '4+'],
  employers: ['0', '1-2', '3-5', '6+'],
  reasons: ['salary', 'study', 'ecology', 'no_work', 'friends', 'family', 'other'],
  tryDay: ['yes', 'maybe', 'no'],
  barrier: ['awkward', 'dont_know_who', 'no_time', 'parents', 'not_interested', 'other'],
} as const
