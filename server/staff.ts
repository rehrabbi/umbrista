import type pg from 'pg'
import { pool } from './db.js'
import { MESSAGES, errorLabel, fail, sameOrigin, type ApiRequest, type Reply } from './http.js'
import type { Queryable } from './ratelimit.js'
import type { Dataset } from './repo/staff.js'
import { readSession, type Session } from './session.js'

/*
 * The staff functions' shared plumbing (api/staff/*). Each takes one method and answers anything
 * else with 405; a POST whose Origin is another site gets 403 before anything is read; a function
 * for signed-in staff answers 401 without a live session; and any failure is a generic 500, logged
 * by kind only, never with the request (no email, password or cookie reaches a log).
 */

/** The demo role's pool: queries, and one connection at a time for re-seeding (server/demo.ts). */
export type DemoQueryable = Pick<pg.Pool, 'query' | 'connect'>

/** What a staff function runs against; tests and the e2e server give their own. */
export interface StaffDeps {
  now?: () => Date
  /** The app's pool: sessions, staff accounts and, for a real session, the records. */
  pool?: () => Queryable
  /** The demo role's pool: a demo session's records, and nothing else. */
  demoPool?: () => DemoQueryable
  /** How a password is checked (tests count the calls). */
  verify?: (password: string, hash: string) => Promise<boolean>
}

export interface StaffCall {
  req: ApiRequest
  res: Reply
  /** The app's pool. */
  db: Queryable
  /** The demo role's pool, made only when a demo session needs it. */
  demoDb: () => DemoQueryable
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
  const demoDb = deps.demoPool ?? (() => pool('demo'))

  return async function handler(req: ApiRequest, res: Reply): Promise<void> {
    if (req.method !== method) {
      res.setHeader('Allow', method)
      return fail(res, 405, MESSAGES.method)
    }
    if (method === 'POST' && !sameOrigin(req.headers)) return fail(res, 403, MESSAGES.crossSite)
    try {
      await run({ req, res, db: db(), demoDb, now: now() })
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

/** Where a session's records are: the database role to ask, and the dataset it may read and change. */
export interface Records {
  pool: Queryable
  dataset: Dataset
}

/**
 * Where a session's records (the three lists, and status changes) come from. This is the one place
 * a demo session is told apart: a demo session reads and changes only the `demo` dataset, through
 * the demo role's pool, which has no privilege on any real table; a real session reads and changes
 * only `public`, through the app's role, which has none in `demo`. Each side is held apart twice:
 * by the tables named and by the role's grants. Sessions themselves are always read through the
 * app's pool (the demo role cannot read `public.sessions`).
 */
export function recordsFor(session: Session, call: StaffCall): Records {
  return session.demo ? { pool: call.demoDb(), dataset: 'demo' } : { pool: call.db, dataset: 'public' }
}
