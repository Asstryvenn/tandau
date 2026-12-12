import type { Interest } from '@/lib/catalog/interests'

/** The "conditions of my return" a student can pick. One list for UI, API and matching. */
export const CONDITION_IDS = ['field', 'salary_from', 'try_first', 'mentor', 'study_nearby', 'housing', 'community'] as const
export type ConditionId = (typeof CONDITION_IDS)[number]
export type Importance = 1 | 2 | 3

/** Salary choices in tenge for "salary_from". */
export const SALARY_STEPS = [200_000, 300_000, 400_000, 500_000] as const
export const DEFAULT_SALARY = 300_000

export type ChosenCondition = { id: ConditionId; importance: Importance; param?: number }

export type SourceRef = { name: string; url?: string | null; asOf?: string | null }

export type SnapshotOpportunity = {
  id: string
  title: string
  hostName: string
  kind: 'job_shadow' | 'micro_task' | 'excursion' | 'mentor_call' | 'volunteer'
  tags: string[]
  startsAt: Date | null
  capacity: number
  taken: number
  hostStatus: 'pending' | 'verified' | 'blocked'
  isDemo: boolean
}
export type SnapshotOrg = { id: string; name: string; kind: string; tags: string[]; status: 'pending' | 'verified' | 'blocked'; isDemo: boolean }
export type SnapshotMentor = { id: string; name: string; profession: string; tags: string[]; isDemo: boolean }
export type SnapshotCareerStep = {
  id: string
  role: string
  tags: string[]
  salaryMin: number | null
  salaryMax: number | null
  isDemo: boolean
  source: SourceRef
}
export type SnapshotCost = { id: string; item: 'rent_1room' | 'food' | 'transport'; min: number; max: number; isDemo: boolean; source: SourceRef }

/** Everything known about one place, read once per request. */
export type PlaceSnapshot = {
  opportunities: SnapshotOpportunity[]
  orgs: SnapshotOrg[]
  mentors: SnapshotMentor[]
  careerSteps: SnapshotCareerStep[]
  costs: SnapshotCost[]
  /** City average salary (a published statistic), used when there is no data by profession. */
  avgSalary: { value: number; period: string; source: SourceRef } | null
}

export type Reason = { key: string; params: Record<string, string | number> }
export type Evidence = {
  kind: 'opportunity' | 'career' | 'mentor' | 'org' | 'cost'
  id: string
  title: string
  isDemo: boolean
  source?: SourceRef
}
export type Verdict = {
  conditionId: ConditionId
  importance: Importance
  status: 'have' | 'missing' | 'unknown'
  reason: Reason
  evidence: Evidence[]
}
export type TodayPick = { opportunityId: string; title: string; hostName: string; isDemo: boolean; startsAt: Date | null; score: number; reasons: Reason[] }
export type MatchResult = {
  verdicts: Verdict[]
  coverage: { have: number; total: number; weighted: number }
  today: TodayPick[]
}

export type MatchInput = {
  conditions: ChosenCondition[]
  interests: (Interest | string)[]
  data: PlaceSnapshot
  now: Date
}
