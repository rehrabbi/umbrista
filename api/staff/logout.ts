import { noContent } from '../../server/http'
import { CLEARED_COOKIE, endSession } from '../../server/session'
import { staffFunction, type StaffDeps } from '../../server/staff'

/**
 * POST /api/staff/logout: deletes the session, if there is one, and clears the cookie. Always 204
 * (or 500 if the session could not be deleted; the cookie is cleared either way).
 */
export function logout(deps: StaffDeps = {}) {
  return staffFunction('/api/staff/logout', 'POST', deps, async ({ req, res, db }) => {
    res.setHeader('Set-Cookie', CLEARED_COOKIE)
    await endSession(req, db)
    noContent(res)
  })
}

export default logout()
