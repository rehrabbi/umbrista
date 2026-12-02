import type { StaffMe } from '../../shared/staff'
import { MESSAGES, fail, json } from '../../server/http'
import { staffName } from '../../server/repo/staff'
import { signedInFunction, type StaffDeps } from '../../server/staff'

/** The name a demo session goes by (the demo itself is plan Task 16). */
const DEMO_NAME = 'Demo'

/** GET /api/staff/me: who is signed in. `{ demo, name }`, or 401. */
export function me(deps: StaffDeps = {}) {
  return signedInFunction('/api/staff/me', 'GET', deps, async ({ res, db, session }) => {
    if (session.demo || session.staffId === null) return json(res, 200, { demo: true, name: DEMO_NAME } satisfies StaffMe)
    const name = await staffName(db, session.staffId)
    if (name === null) return fail(res, 401, MESSAGES.unauthorized)
    json(res, 200, { demo: false, name } satisfies StaffMe)
  })
}

export default me()
