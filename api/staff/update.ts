import { StatusInput, stepsTo, type NewStatus } from '../../shared/staff.js'
import { BodyError, MESSAGES, fail, noContent, readJson } from '../../server/http.js'
import { changeStatus } from '../../server/repo/staff.js'
import { recordsFor, signedInFunction, type StaffDeps } from '../../server/staff.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * POST /api/staff/update `{ kind, id, status }`: seats a reservation, or makes an order ready or
 * collected, recording who did it and when. 204 when done, or when the record already had that
 * status (who and when stay as they were). 422 for a status the kind does not have, or one that
 * would move backwards; 404, the same way, for an id that is not a UUID or not a record; 401
 * without a session. A demo session changes only the demo's records, with no staff member as who:
 * a real record's id is not a record there, so it is the same 404 and nothing changes (Review
 * Focus 5). A real session sending a demo record's id gets the same 404.
 */
export function update(deps: StaffDeps = {}) {
  return signedInFunction('/api/staff/update', 'POST', deps, async (call) => {
    const { req, res, session } = call
    let body: unknown
    try {
      body = await readJson(req)
    } catch (error) {
      const status = error instanceof BodyError ? error.status : 400
      return fail(res, status, status === 413 ? MESSAGES.tooLarge : MESSAGES.badRequest)
    }
    const parsed = StatusInput.safeParse(body)
    if (!parsed.success) return fail(res, 400, MESSAGES.badRequest)
    const { kind, id, status } = parsed.data

    if (!stepsTo(kind, status)) return fail(res, 422, MESSAGES.invalid)
    if (typeof id !== 'string' || !UUID.test(id)) return fail(res, 404, MESSAGES.notFound)

    // A real session always has its staff member (the sessions table checks it); a demo session never.
    if (!session.demo && session.staffId === null) return fail(res, 401, MESSAGES.unauthorized)
    const { pool, dataset } = recordsFor(session, call)

    const change = await changeStatus(pool, dataset, kind, id, status as NewStatus, session.demo ? null : session.staffId)
    if (change === 'missing') return fail(res, 404, MESSAGES.notFound)
    if (change === 'refused') return fail(res, 422, MESSAGES.invalid)
    noContent(res)
  })
}

export default update()
