import { db } from '@/server/db'

type OrgInput = { status?: 'pending' | 'verified' | 'blocked'; isDemo?: boolean; name?: string }

export async function makeOrg({ status = 'verified', isDemo = false, name = 'Тестовая организация' }: OrgInput = {}) {
  const [row] = await db()<{ id: string }[]>`
    insert into orgs (place_id, name, kind, source, verified_status, is_demo)
    values ('temirtau', ${name}, 'business', 'test', ${status}, ${isDemo})
    returning id`
  return row!.id
}

type OppInput = {
  orgId: string
  startsAt?: Date | null
  status?: 'draft' | 'published' | 'closed'
  isDemo?: boolean
  capacity?: number
  tags?: string[]
  titleKk?: string | null
}

export async function makeOpportunity({ orgId, startsAt = null, status = 'published', isDemo = false, capacity = 3, tags = [], titleKk = null }: OppInput) {
  const [row] = await db()<{ id: string }[]>`
    insert into opportunities (place_id, org_id, kind, title_ru, title_kk, tags, starts_at, duration_minutes, capacity, group_format, status, is_demo)
    values ('temirtau', ${orgId}, 'job_shadow', 'День в офисе', ${titleKk}, ${tags}, ${startsAt}, 120, ${capacity}, 'group', ${status}, ${isDemo})
    returning id`
  return row!.id
}
