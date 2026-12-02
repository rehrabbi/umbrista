import { BodyError, MESSAGES, fail, noContent, readJson } from '../../server/http.js'
import { CLEARED_COOKIE, endSession } from '../../server/session.js'
import { staffFunction, type StaffDeps } from '../../server/staff.js'

/**
 * POST /api/staff/logout `{}`: deletes the session, if there is one, and clears the cookie. 204,
 * with or without a session (500 if the session could not be deleted; the cookie is cleared either
 * way). Like every staff POST it needs a JSON body, which a plain cross-site form cannot send:
 * anything else is 400 and signs no one out.
 */
export function logout(deps: StaffDeps = {}) {
  return staffFunction('/api/staff/logout', 'POST', deps, async ({ req, res, db }) => {
    try {
      await readJson(req)
    } catch (error) {
      const status = error instanceof BodyError ? error.status : 400
      return fail(res, status, status === 413 ? MESSAGES.tooLarge : MESSAGES.badRequest)
    }
    res.setHeader('Set-Cookie', CLEARED_COOKIE)
    await endSession(req, db)
    noContent(res)
  })
}

export default logout()
