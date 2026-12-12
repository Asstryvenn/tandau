import 'server-only'
import { db } from '@/server/db'

export type Fact = {
  key: string
  value_text: string
  measure: string
  geo: string
  period: string
  source_name: string
  source_url: string
  caveat: string | null
  is_demo: boolean
}

/** Published numbers with sources: this place's first, then national context. */
export async function listFacts(placeId: string, locale: 'kk' | 'ru'): Promise<Fact[]> {
  const kk = locale === 'kk'
  return db()<Fact[]>`
    select key, value_text,
           case when ${kk} then measure_kk else measure_ru end as measure,
           case when ${kk} then geo_kk else geo_ru end as geo,
           period, source_name, source_url,
           case when ${kk} then caveat_kk else caveat_ru end as caveat,
           is_demo
    from facts
    where is_published and (place_id = ${placeId} or place_id is null)
    order by sort, key`
}
