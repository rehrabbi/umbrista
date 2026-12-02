import { pool } from './db'
import { MESSAGES, errorLabel, fail, sameOrigin, type ApiRequest, type Reply } from './http'
import type { Queryable } from './ratelimit'
import { readSession, type Session } from './session'

/*
 * The staff functions' shared plumbing (api/staff/*). Each takes one method and answers anything
 * else with 405; a POST whose Origin is another site gets 403 before anything is read; a function
 * for signed-in staff answers 401 without a live session; and any failure is a generic 500, logged
 * by kind only, never with the request (no email, password or cookie reaches a log).
 */

/** What a staff function runs against; tests and the e2e server give their own. */
export interface StaffDeps {
  now?: () => Date
  /** The app's pool: sessions, staff accounts and, for a real session, the records. */
  pool?: () => Queryable
  /** How a password is checked (tests count the calls). */
  verify?: (password: string, hash: string) => Promise<boolean>
}

export interface StaffCall {
  req: ApiRequest
  res: Reply
  db: Queryable
  now: Date
}

export interface SignedInCall extends StaffCall {
  session: Session
}

type Method = 'GET' | 'POST'

/** A staff function anyone may call (sign-in and sign-out). */
export function staffFunction(path: string, method: Method, deps: StaffDeps, run: (call: StaffCall) => Promise<void>) {
  const now = deps.now ?? (() => new Date())
  const db = deps.pool ?? (() => pool('app'))

  return async function handler(req: ApiRequest, res: Reply): Promise<void> {
    if (req.method !== method) {
      res.setHeader('Allow', method)
      return fail(res, 405, MESSAGES.method)
    }
    if (method === 'POST' && !sameOrigin(req.headers)) return fail(res, 403, MESSAGES.crossSite)
    try {
      await run({ req, res, db: db(), now: now() })
    } catch (error) {
      console.error(`${method} ${path} failed: ${errorLabel(error)}`)
      fail(res, 500, MESSAGES.server)
    }
  }
}

/** A staff function for signed-in staff only: 401 without a live session. */
export function signedInFunction(path: string, method: Method, deps: StaffDeps, run: (call: SignedInCall) => Promise<void>) {
  return staffFunction(path, method, deps, async (call) => {
    const session = await readSession(call.req, call.db)
    if (!session) return fail(call.res, 401, MESSAGES.unauthorized)
    await run({ ...call, session })
  })
}

/**
 * The database a session's records (the three lists, and status changes) come from, or null if
 * the session may not see any.
 *
 * TASK 16 (the demo): this is the one place a demo session is told apart. A demo session must read
 * and change only the demo dataset, through `pool(session.demo ? 'demo' : 'app')` and the demo
 * schema's tables. Until then a demo session gets no records at all, so it can never reach real ones.
 */
export function recordsFor(session: Session, call: StaffCall): Queryable | null {
  if (session.demo) return null
  return call.db
}
