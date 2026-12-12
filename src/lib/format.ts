/** Temirtau time (UTC+5) whatever the phone's time zone is. */
const ZONE = 'Etc/GMT-5'

const slot = {
  ru: new Intl.DateTimeFormat('ru-RU', { timeZone: ZONE, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }),
  kk: new Intl.DateTimeFormat('kk-KZ', { timeZone: ZONE, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }),
}

/** "14 декабря, 10:00" / "14 желтоқсан, 10:00". */
export function formatSlotTime(iso: string | Date, locale: 'kk' | 'ru'): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const parts = slot[locale].formatToParts(d)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('day')} ${get('month')}, ${get('hour')}:${get('minute')}`
}

/** "2 ч" / "2 сағ", "1 ч 30 мин". */
export function formatDuration(minutes: number, locale: 'kk' | 'ru'): string {
  const [h, m] = locale === 'kk' ? ['сағ', 'мин'] : ['ч', 'мин']
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours ? `${hours} ${h}` : '', rest ? `${rest} ${m}` : ''].filter(Boolean).join(' ')
}
