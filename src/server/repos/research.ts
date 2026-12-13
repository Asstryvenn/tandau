import 'server-only'
import { db } from '@/server/db'
import { HttpError } from '@/server/http'
import { assertCanTouch, type StaffRole } from '@/server/auth'
import { susScore } from '@/lib/sus'
import { PLAN_HYPOTHESES } from '@/lib/research'
import type { HypothesisPatch, InterviewInput, TestResultInput, TestSessionInput } from '@/lib/validation/research'
import type { HypothesisRow, InterviewRow, TestRow } from '@/lib/export/markdown'

/**
 * The team's evidence log: interviews, hypotheses, usability tests with SUS.
 * The demo role (jury) sees and writes test rows only; the README export never takes them.
 */
type Staff = { role: StaffRole }
const demo = (a: Staff) => a.role === 'demo'

export type Interview = InterviewRow & { id: string; segment: string; insight: string | null; is_demo: boolean }
export type Hypothesis = HypothesisRow & { id: string; is_demo: boolean }
export type TestResult = { task_key: string; outcome: 'yes' | 'hint' | 'no'; seconds: number; obstacles: string | null }
export type TestSession = {
  id: string
  label: string
  age: number | null
  role: string
  round: number
  device: string | null
  is_demo: boolean
  created_at: string
  results: TestResult[]
  sus: number | null
}

async function audit(actor: Staff, action: string, target: string | null) {
  await db()`insert into audit_log (actor, action, target) values (${actor.role}, ${action}, ${target})`
}

export async function listInterviews(actor: Staff, onlyReal = false): Promise<Interview[]> {
  return db()<Interview[]>`
    select id, to_char(held_on, 'YYYY-MM-DD') as held_on, segment, who, method, quote, insight, product_change, is_demo
    from interviews
    where (${demo(actor)} and is_demo) or (${!demo(actor)} and (not ${onlyReal} or not is_demo))
    order by held_on, created_at`
}

export async function createInterview(actor: Staff, i: InterviewInput): Promise<{ id: string }> {
  const [row] = await db()<{ id: string }[]>`
    insert into interviews (held_on, segment, who, method, quote, insight, product_change, is_demo)
    values (${i.heldOn}, ${i.segment}, ${i.who}, ${i.method}, ${i.quote}, ${i.insight}, ${i.productChange}, ${demo(actor)})
    returning id`
  await audit(actor, 'interview.create', row!.id)
  return row!
}

async function demoFlag(table: 'interviews' | 'hypotheses' | 'usability_sessions', id: string): Promise<{ is_demo: boolean }> {
  const [row] = await db()<{ is_demo: boolean }[]>`select is_demo from ${db()(table)} where id = ${id}`
  if (!row) throw new HttpError(404, 'not_found')
  return row
}

export async function deleteInterview(actor: Staff, id: string): Promise<void> {
  assertCanTouch(actor, await demoFlag('interviews', id))
  await db()`delete from interviews where id = ${id}`
  await audit(actor, 'interview.delete', id)
}

export async function listHypotheses(actor: Staff, onlyReal = false): Promise<Hypothesis[]> {
  return db()<Hypothesis[]>`
    select id, statement, asked_whom, learned, status, product_change, is_demo
    from hypotheses
    where (${demo(actor)} and is_demo) or (${!demo(actor)} and (not ${onlyReal} or not is_demo))
    order by sort, created_at`
}

export async function createHypothesis(actor: Staff, statement: string): Promise<{ id: string }> {
  const [row] = await db()<{ id: string }[]>`
    insert into hypotheses (statement, sort, is_demo)
    values (${statement}, (select coalesce(max(sort), 0) + 1 from hypotheses), ${demo(actor)})
    returning id`
  await audit(actor, 'hypothesis.create', row!.id)
  return row!
}

/** Adds the starting hypotheses from docs/PLAN.md that are not in the log yet. */
export async function addPlanHypotheses(actor: Staff): Promise<{ added: number }> {
  let added = 0
  for (const statement of PLAN_HYPOTHESES) {
    const exists = await db()`select 1 from hypotheses where statement = ${statement} and is_demo = ${demo(actor)}`
    if (exists.length) continue
    await createHypothesis(actor, statement)
    added++
  }
  return { added }
}

export async function updateHypothesis(actor: Staff, id: string, p: HypothesisPatch): Promise<void> {
  assertCanTouch(actor, await demoFlag('hypotheses', id))
  await db()`
    update hypotheses set asked_whom = ${p.askedWhom}, learned = ${p.learned}, status = ${p.status},
                          product_change = ${p.productChange}, updated_at = now()
    where id = ${id}`
  await audit(actor, 'hypothesis.update', id)
}

export async function deleteHypothesis(actor: Staff, id: string): Promise<void> {
  assertCanTouch(actor, await demoFlag('hypotheses', id))
  await db()`delete from hypotheses where id = ${id}`
  await audit(actor, 'hypothesis.delete', id)
}

export async function listTestSessions(actor: Staff, onlyReal = false): Promise<TestSession[]> {
  return db()<TestSession[]>`
    select s.id, s.label, s.age, s.role, s.round, s.device, s.is_demo, s.created_at,
           coalesce((select json_agg(json_build_object('task_key', r.task_key, 'outcome', r.outcome, 'seconds', r.seconds,
                                                       'obstacles', r.obstacles) order by r.created_at)
                     from usability_results r where r.session_id = s.id), '[]'::json) as results,
           (select score::float8 from sus_responses u where u.session_id = s.id) as sus
    from usability_sessions s
    where (${demo(actor)} and s.is_demo) or (${!demo(actor)} and (not ${onlyReal} or not s.is_demo))
    order by s.round, s.created_at`
}

export async function getTestSession(actor: Staff, id: string): Promise<TestSession | null> {
  return (await listTestSessions(actor)).find((s) => s.id === id) ?? null
}

export async function createTestSession(actor: Staff, i: TestSessionInput): Promise<{ id: string }> {
  const [row] = await db()<{ id: string }[]>`
    insert into usability_sessions (label, age, role, round, device, is_demo)
    values (${i.label}, ${i.age}, ${i.role}, ${i.round}, ${i.device}, ${demo(actor)})
    returning id`
  await audit(actor, 'usability.create', row!.id)
  return row!
}

export async function deleteTestSession(actor: Staff, id: string): Promise<void> {
  assertCanTouch(actor, await demoFlag('usability_sessions', id))
  await db()`delete from usability_sessions where id = ${id}`
  await audit(actor, 'usability.delete', id)
}

/** One result per task: running a task again replaces the earlier result. */
export async function saveTestResult(actor: Staff, id: string, r: TestResultInput): Promise<void> {
  assertCanTouch(actor, await demoFlag('usability_sessions', id))
  await db()`
    insert into usability_results (session_id, task_key, outcome, seconds, obstacles)
    values (${id}, ${r.taskKey}, ${r.outcome}, ${r.seconds}, ${r.obstacles})
    on conflict (session_id, task_key) do update
      set outcome = excluded.outcome, seconds = excluded.seconds, obstacles = excluded.obstacles, created_at = now()`
}

export async function saveSus(actor: Staff, id: string, answers: number[]): Promise<{ score: number }> {
  assertCanTouch(actor, await demoFlag('usability_sessions', id))
  const score = susScore(answers)
  await db()`
    insert into sus_responses (session_id, answers, score) values (${id}, ${answers}, ${score})
    on conflict (session_id) do update set answers = excluded.answers, score = excluded.score, created_at = now()`
  await audit(actor, 'usability.sus', id)
  return { score }
}

/** Rows for the README tables: one per task result. */
export function testRows(sessions: TestSession[]): TestRow[] {
  return sessions.flatMap((s) => s.results.map((r) => ({ label: s.label, age: s.age, role: s.role, ...r })))
}
