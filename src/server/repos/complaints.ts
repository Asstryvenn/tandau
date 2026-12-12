import 'server-only'
import { db } from '@/server/db'
import { HttpError } from '@/server/http'
import type { ComplaintInput } from '@/lib/validation/booking'

/** Stores a complaint and leaves a trace in the audit log for the team. */
export async function createComplaint(input: ComplaintInput, sessionId: string | null): Promise<{ id: string }> {
  const sql = db()
  const exists =
    input.targetType === 'opportunity'
      ? await sql`select 1 from opportunities where id = ${input.targetId}`
      : input.targetType === 'org'
        ? await sql`select 1 from orgs where id = ${input.targetId}`
        : await sql`select 1 from mentors where id = ${input.targetId}`
  if (!exists.length) throw new HttpError(404, 'not_found')
  return sql.begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into complaints (target_type, target_id, reason, text, session_id)
      values (${input.targetType}, ${input.targetId}, ${input.reason}, ${input.text ?? null}, ${sessionId})
      returning id`
    await tx`insert into audit_log (actor, action, target, meta)
             values (${sessionId ? 'student' : 'anonymous'}, 'complaint.create', ${row!.id},
                     ${tx.json({ targetType: input.targetType, targetId: input.targetId, reason: input.reason })})`
    return row!
  })
}
