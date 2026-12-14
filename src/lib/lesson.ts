import type { Dictionary } from '@/i18n/dictionaries'
import { fill } from '@/i18n/format'
import type { GradeBand } from '@/lib/catalog/interests'

/** An organization as the lesson generator sees it. */
export type LessonOrg = {
  id: string
  name: string
  status: 'pending' | 'verified' | 'blocked'
  acceptsTeens: boolean
  isDemo: boolean
  /** Seats left in its open invitations. */
  openSlots: number
}

type LessonInvitation = { id: string; groupFormat: string; isDemo: boolean; seatsLeft: number; startsAt: Date | null }

export function pickLessonInvitations<T extends LessonInvitation>(invitations: T[]): T[] {
  return invitations.filter((invitation) =>
    !invitation.isDemo && invitation.groupFormat === 'group' && invitation.seatsLeft > 0 && invitation.startsAt !== null,
  ).slice(0, 3)
}

export type LessonBlock = { kind: 'intro' | 'orgs' | 'task' | 'discuss' | 'book'; from: number; to: number; title: string; steps: string[] }
export type Lesson = { grade: GradeBand; orgs: LessonOrg[]; task: string; blocks: LessonBlock[] }

export const LESSON_ORG_LIMIT = 3

/**
 * At most three organizations a class can actually go to: checked by the team, taking teenagers.
 * Pending and blocked ones never get in. Real ones first, then those with open seats; otherwise the given order.
 */
export function pickLessonOrgs(orgs: LessonOrg[]): LessonOrg[] {
  return orgs
    .filter((o) => o.status === 'verified' && o.acceptsTeens)
    .map((o, i) => ({ o, i }))
    .sort((a, b) => Number(a.o.isDemo) - Number(b.o.isDemo) || Number(b.o.openSlots > 0) - Number(a.o.openSlots > 0) || a.i - b.i)
    .slice(0, LESSON_ORG_LIMIT)
    .map(({ o }) => o)
}

/** Minutes of each part; they add up to one 45-minute lesson. */
const PLAN: [LessonBlock['kind'], number][] = [
  ['intro', 5],
  ['orgs', 10],
  ['task', 5],
  ['discuss', 13],
  ['book', 12],
]

/**
 * A 45-minute homeroom lesson for one grade. Deterministic: the same grade and organizations give the same plan.
 * It ends with every student booking a real day at work, not with a talk about it.
 */
export function buildLesson(grade: GradeBand, orgs: LessonOrg[], t: Dictionary['lesson'], hasGroupInvitations = false): Lesson {
  const picked = pickLessonOrgs(orgs)
  const task = t.blocks.task.byGrade[grade]
  const steps: Record<LessonBlock['kind'], string[]> = {
    intro: t.blocks.intro.steps,
    orgs: picked.length ? [...picked.map((o) => fill(t.blocks.orgs.item, { name: o.name })), t.blocks.orgs.invite] : [t.blocks.orgs.none],
    task: [task, ...t.blocks.task.steps],
    discuss: [t.blocks.discuss.byGrade[grade], ...t.blocks.discuss.steps],
    book: hasGroupInvitations ? t.blocks.book.steps : [t.noGroupInvitations, t.withoutInvitations],
  }
  let at = 0
  const blocks = PLAN.map(([kind, minutes]) => {
    const block = { kind, from: at, to: at + minutes, title: t.blocks[kind].title, steps: steps[kind] }
    at += minutes
    return block
  })
  return { grade, orgs: picked, task, blocks }
}
