/** Booking life cycle. Who may do what is a table, so it can be read and tested at a glance. */
export const BOOKING_STATUSES = ['requested', 'time_proposed', 'confirmed', 'declined', 'cancelled', 'completed', 'no_show'] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]
export type BookingAction = 'confirm' | 'decline' | 'propose_time' | 'accept_time' | 'cancel' | 'complete' | 'no_show'
export type BookingActor = 'student' | 'org' | 'admin'

type Rule = { from: BookingStatus[]; to: BookingStatus; by: BookingActor[] }

const RULES: Record<BookingAction, Rule> = {
  confirm: { from: ['requested'], to: 'confirmed', by: ['org', 'admin'] },
  decline: { from: ['requested', 'time_proposed'], to: 'declined', by: ['org', 'admin'] },
  propose_time: { from: ['requested'], to: 'time_proposed', by: ['org', 'admin'] },
  accept_time: { from: ['time_proposed'], to: 'confirmed', by: ['student'] },
  cancel: { from: ['requested', 'time_proposed', 'confirmed'], to: 'cancelled', by: ['student', 'admin'] },
  complete: { from: ['confirmed'], to: 'completed', by: ['org', 'admin'] },
  no_show: { from: ['confirmed'], to: 'no_show', by: ['org', 'admin'] },
}

/** The status after the action, or null when the action is not allowed. */
export function nextStatus(current: BookingStatus, action: BookingAction, actor: BookingActor): BookingStatus | null {
  const rule = RULES[action]
  return rule.from.includes(current) && rule.by.includes(actor) ? rule.to : null
}

/** Statuses that hold a seat. Keep in sync with book_opportunity(). */
export const ACTIVE_STATUSES: BookingStatus[] = ['requested', 'time_proposed', 'confirmed']
