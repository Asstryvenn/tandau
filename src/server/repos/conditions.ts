import 'server-only'
import { db } from '@/server/db'
import type { ChosenCondition, ConditionId, Importance } from '@/lib/match/types'

/** Replaces the student's conditions in one transaction. */
export async function saveConditions(sessionId: string, conditions: ChosenCondition[]): Promise<void> {
  await db().begin(async (tx) => {
    await tx`delete from student_conditions where session_id = ${sessionId}`
    for (const c of conditions) {
      await tx`
        insert into student_conditions (session_id, condition_id, importance, param)
        values (${sessionId}, ${c.id}, ${c.importance}, ${c.param ?? null})`
    }
  })
}

export async function getConditions(sessionId: string): Promise<ChosenCondition[]> {
  const rows = await db()<{ condition_id: ConditionId; importance: Importance; param: number | null }[]>`
    select sc.condition_id, sc.importance, sc.param
    from student_conditions sc join conditions c on c.id = sc.condition_id
    where sc.session_id = ${sessionId}
    order by c.sort`
  return rows.map((r) => ({ id: r.condition_id, importance: r.importance, ...(r.param === null ? {} : { param: r.param }) }))
}
