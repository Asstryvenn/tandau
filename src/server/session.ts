import 'server-only'
import { cookies } from 'next/headers'
import type { NextRequest, NextResponse } from 'next/server'
import { db } from '@/server/db'
import { hashSecret, newRecoveryCode, normalizeRecoveryCode, randomToken } from '@/server/crypto'
import type { SessionInput } from '@/lib/validation/session'
import type { BaselineContacts, GradeBand, Interest } from '@/lib/catalog/interests'

export const SESSION_COOKIE = 'tandau_sid'
const MAX_AGE_SEC = 180 * 24 * 3600

/** The only things we know about a student. No name, phone, school or location. */
export type StudentSession = {
  id: string
  placeId: string
  lang: 'kk' | 'ru'
  gradeBand: GradeBand
  interests: Interest[]
  baselineContacts: BaselineContacts
  nickname: string | null
  isDemo: boolean
  createdAt: string
}

type Row = {
  id: string
  place_id: string
  lang: 'kk' | 'ru'
  grade_band: GradeBand
  interests: Interest[]
  baseline_contacts: BaselineContacts
  nickname: string | null
  is_demo: boolean
  created_at: Date
}

const COLUMNS = ['id', 'place_id', 'lang', 'grade_band', 'interests', 'baseline_contacts', 'nickname', 'is_demo', 'created_at']

function toSession(row: Row): StudentSession {
  return {
    id: row.id,
    placeId: row.place_id,
    lang: row.lang,
    gradeBand: row.grade_band,
    interests: row.interests,
    baselineContacts: row.baseline_contacts,
    nickname: row.nickname,
    isDemo: row.is_demo,
    createdAt: row.created_at.toISOString(),
  }
}

/** Fields safe to send back to the browser. */
export function publicSession(s: StudentSession) {
  return {
    lang: s.lang,
    gradeBand: s.gradeBand,
    interests: s.interests,
    baselineContacts: s.baselineContacts,
    nickname: s.nickname,
    isDemo: s.isDemo,
    createdAt: s.createdAt,
  }
}

export async function createSession(
  input: SessionInput & { placeId: string; isDemo: boolean },
): Promise<{ session: StudentSession; token: string; recoveryCode: string }> {
  const token = randomToken()
  const recoveryCode = newRecoveryCode()
  const [row] = await db()<Row[]>`
    insert into student_sessions (token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts, nickname, is_demo)
    values (${hashSecret(token)}, ${hashSecret(normalizeRecoveryCode(recoveryCode)!)}, ${input.placeId}, ${input.lang},
            ${input.gradeBand}, ${input.interests}, ${input.baselineContacts}, ${input.nickname ?? null}, ${input.isDemo})
    returning ${db()(COLUMNS)}`
  return { session: toSession(row!), token, recoveryCode }
}

/** Finds a live session by its cookie token and keeps it alive for another 180 days. */
export async function findSessionByToken(token: string | undefined | null): Promise<StudentSession | null> {
  if (!token || token.length > 100) return null
  const [row] = await db()<Row[]>`
    update student_sessions
       set last_seen_at = now(), expires_at = now() + interval '180 days'
     where token_hash = ${hashSecret(token)} and expires_at > now()
    returning ${db()(COLUMNS)}`
  return row ? toSession(row) : null
}

/** Logs in with a recovery code: issues a new cookie token, the old one stops working. */
export async function restoreByCode(code: string): Promise<{ session: StudentSession; token: string } | null> {
  const normalized = normalizeRecoveryCode(code)
  if (!normalized) return null
  const token = randomToken()
  const [row] = await db()<Row[]>`
    update student_sessions
       set token_hash = ${hashSecret(token)}, last_seen_at = now(), expires_at = now() + interval '180 days'
     where recovery_hash = ${hashSecret(normalized)} and expires_at > now()
    returning ${db()(COLUMNS)}`
  return row ? { session: toSession(row), token } : null
}

/** "Delete my data": removes the session and, by cascade, its conditions, bookings and metrics. */
export async function deleteSession(id: string): Promise<void> {
  await db()`delete from student_sessions where id = ${id}`
}

export function getSessionFromRequest(request: NextRequest): Promise<StudentSession | null> {
  return findSessionByToken(request.cookies.get(SESSION_COOKIE)?.value)
}

/** For server components and server actions. */
export async function getCurrentSession(): Promise<StudentSession | null> {
  const jar = await cookies()
  return findSessionByToken(jar.get(SESSION_COOKIE)?.value)
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SEC,
  })
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 0 })
}
