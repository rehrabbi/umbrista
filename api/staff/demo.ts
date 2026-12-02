import { ensureDemo } from '../../server/demo.js'
import { BodyError, MESSAGES, fail, noContent, readJson } from '../../server/http.js'
import { hit, visitorKey } from '../../server/ratelimit.js'
import { createSession, endSession, sessionCookie } from '../../server/session.js'
import { staffFunction, type StaffDeps } from '../../server/staff.js'

/** Demo sessions a visitor may start in an hour. */
const STARTS = 20
const WINDOW = 60 * 60

/**
 * POST /api/staff/demo `{}`: starts a demo session, with no account and no password, and sets its
 * cookie for 2 hours. 204.
 *
 * A demo session sees and changes only the demo's invented records (server/staff.ts recordsFor).
 * Like every staff POST it needs a JSON body and the site's own Origin. Each start counts against
 * the visitor's limit (the 21st in an hour is 429). A session this browser already had is ended
 * first, as its cookie is about to be replaced. If the demo has drifted from tonight (the nightly
 * job has not run since the night turned), it is re-seeded before the session starts.
 */
export function demo(deps: StaffDeps = {}) {
  return staffFunction('/api/staff/demo', 'POST', deps, async ({ req, res, db, demoDb, now }) => {
    try {
      await readJson(req)
    } catch (error) {
      const status = error instanceof BodyError ? error.status : 400
      return fail(res, status, status === 413 ? MESSAGES.tooLarge : MESSAGES.badRequest)
    }

    const limit = await hit(visitorKey(req), 'staff-demo', STARTS, WINDOW, db)
    if (!limit.ok) {
      res.setHeader('Retry-After', String(limit.retryAfter))
      return fail(res, 429, MESSAGES.tooMany)
    }

    await ensureDemo(demoDb(), now)
    await endSession(req, db)
    const token = await createSession(null, true, db)
    res.setHeader('Set-Cookie', sessionCookie(token, true))
    noContent(res)
  })
}

export default demo()
