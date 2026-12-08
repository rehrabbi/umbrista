import { createHash, randomBytes } from 'node:crypto'
import type { IncomingHttpHeaders } from 'node:http'
import { pool } from './db.js'
import type { Queryable } from './ratelimit.js'

/*
 * Server-side sessions for the staff view (plan Task 15) and its demo (plan Task 16, api/staff/demo.ts).
 *
 * A session is a random token: 32 bytes from the operating system's generator, sent to the
 * browser in base64url in the `__Host-umbrista_session` cookie, which is HttpOnly (no script can
 * read it), Secure (HTTPS only; browsers treat localhost as secure too), SameSite=Lax (not sent
 * with another site's POST) and for the whole site. The database keeps only the token's SHA-256,
 * so a copy of the sessions table cannot be turned back into a working cookie.
 *
 * The `__Host-` prefix (security audit L10) makes the browser refuse the cookie unless it is
 * Secure, has Path=/ and has no Domain, so no subdomain can plant a session for this site. A
 * cookie under the old name, `umbrista_session`, is not a session.
 *
 * A session lasts a fixed 7 days (a demo session 2 hours) and is never renewed: when it ends, the
 * staff member signs in again. Signing out deletes the row.
 */

export const SESSION_COOKIE = '__Host-umbrista_session'
export const STAFF_SESSION_SECONDS = 7 * 24 * 60 * 60
export const DEMO_SESSION_SECONDS = 2 * 60 * 60

/** Who a request is: a staff member, or a demo session with no staff member. */
export interface Session {
  staffId: string | null
  demo: boolean
}

/** 32 bytes in base64url, without padding. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/
/** How many expired sessions one sign-in deletes at most, so the sweep stays cheap. */
const SWEEP = 100

const ATTRIBUTES = 'HttpOnly; Secure; SameSite=Lax; Path=/'

/** The value of a Set-Cookie header that gives the browser `token` for as long as the session lasts. */
export function sessionCookie(token: string, demo: boolean): string {
  const maxAge = demo ? DEMO_SESSION_SECONDS : STAFF_SESSION_SECONDS
  return `${SESSION_COOKIE}=${token}; ${ATTRIBUTES}; Max-Age=${maxAge}`
}

/** The value of a Set-Cookie header that makes the browser forget the session at once. */
export const CLEARED_COOKIE = `${SESSION_COOKIE}=; ${ATTRIBUTES}; Max-Age=0`

/** The SHA-256 of a token, in hex: all the database ever holds of it. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** The session token in a request's Cookie header, or null if there is none or it is not well formed. */
export function sessionToken(headers: IncomingHttpHeaders): string | null {
  const header = headers.cookie
  if (typeof header !== 'string') return null
  for (const part of header.split(';')) {
    const pair = part.trim()
    const equals = pair.indexOf('=')
    if (equals === -1 || pair.slice(0, equals) !== SESSION_COOKIE) continue
    const value = pair.slice(equals + 1)
    return TOKEN.test(value) ? value : null
  }
  return null
}

/**
 * Starts a session and returns its token, for the cookie. A staff session has its staff member;
 * a demo session has none (the table's check says the same).
 */
export async function createSession(staffId: string | null, demo: boolean, db: Queryable = pool('app')): Promise<string> {
  if (demo ? staffId !== null : staffId === null) {
    throw new TypeError('A staff session needs its staff member, and a demo session has none.')
  }
  const token = randomBytes(32).toString('base64url')
  await db.query(
    `insert into public.sessions (token_hash, staff_id, demo, expires_at)
     values ($1, $2, $3, now() + make_interval(secs => $4))`,
    [hashToken(token), staffId, demo, demo ? DEMO_SESSION_SECONDS : STAFF_SESSION_SECONDS],
  )
  // Sessions that have ended are of no use to anyone; a few go with each new one, and the nightly
  // job (plan Task 16) deletes the rest. A failed sweep is left to the next one.
  try {
    await db.query(
      `delete from public.sessions
       where expires_at <= now()
         and token_hash in (select token_hash from public.sessions where expires_at <= now() limit ${SWEEP})`,
    )
  } catch {
    // Ignored on purpose; the new session is already stored.
  }
  return token
}

/**
 * The live session a request's cookie names, or null: no cookie, a malformed one, a token the
 * server never made, or a session that has expired. A request without a well-formed cookie never
 * reaches the database.
 */
export async function readSession(req: { headers: IncomingHttpHeaders }, db: Queryable = pool('app')): Promise<Session | null> {
  const token = sessionToken(req.headers)
  if (!token) return null
  const { rows } = await db.query<{ staff_id: string | null; demo: boolean }>(
    'select staff_id, demo from public.sessions where token_hash = $1 and expires_at > now()',
    [hashToken(token)],
  )
  const row = rows[0]
  return row ? { staffId: row.staff_id, demo: row.demo } : null
}

/** Deletes the session a request's cookie names, if there is one. */
export async function endSession(req: { headers: IncomingHttpHeaders }, db: Queryable = pool('app')): Promise<void> {
  const token = sessionToken(req.headers)
  if (!token) return
  await db.query('delete from public.sessions where token_hash = $1', [hashToken(token)])
}
