import { describe, expect, it } from 'vitest'
import { BOOKING_STATUSES, nextStatus, type BookingAction, type BookingActor, type BookingStatus } from '@/lib/booking/state'

// Every allowed transition. Anything not in this table must return null.
const ALLOWED: [BookingStatus, BookingAction, BookingActor, BookingStatus][] = [
  ['requested', 'confirm', 'org', 'confirmed'],
  ['requested', 'confirm', 'admin', 'confirmed'],
  ['requested', 'decline', 'org', 'declined'],
  ['requested', 'decline', 'admin', 'declined'],
  ['time_proposed', 'decline', 'org', 'declined'],
  ['time_proposed', 'decline', 'admin', 'declined'],
  ['requested', 'propose_time', 'org', 'time_proposed'],
  ['requested', 'propose_time', 'admin', 'time_proposed'],
  ['time_proposed', 'accept_time', 'student', 'confirmed'],
  ['requested', 'cancel', 'student', 'cancelled'],
  ['time_proposed', 'cancel', 'student', 'cancelled'],
  ['confirmed', 'cancel', 'student', 'cancelled'],
  ['requested', 'cancel', 'admin', 'cancelled'],
  ['time_proposed', 'cancel', 'admin', 'cancelled'],
  ['confirmed', 'cancel', 'admin', 'cancelled'],
  ['confirmed', 'complete', 'org', 'completed'],
  ['confirmed', 'complete', 'admin', 'completed'],
  ['confirmed', 'no_show', 'org', 'no_show'],
  ['confirmed', 'no_show', 'admin', 'no_show'],
]
const ACTIONS: BookingAction[] = ['confirm', 'decline', 'propose_time', 'accept_time', 'cancel', 'complete', 'no_show']
const ACTORS: BookingActor[] = ['student', 'org', 'admin']

describe('nextStatus', () => {
  it('matches the transition table for every status × action × actor', () => {
    for (const s of BOOKING_STATUSES)
      for (const a of ACTIONS)
        for (const who of ACTORS) {
          const row = ALLOWED.find(([f, act, by]) => f === s && act === a && by === who)
          expect(nextStatus(s, a, who), `${s} + ${a} by ${who}`).toBe(row ? row[3] : null)
        }
  })

  it('examples from the plan', () => {
    expect(nextStatus('completed', 'decline', 'org')).toBeNull()
    expect(nextStatus('requested', 'confirm', 'org')).toBe('confirmed')
    expect(nextStatus('requested', 'confirm', 'student')).toBeNull()
  })
})
