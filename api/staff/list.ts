import { z } from 'zod'
import { cafeNight } from '../../shared/hours.js'
import { LIST_KINDS, type StaffList } from '../../shared/staff.js'
import { MESSAGES, fail, json } from '../../server/http.js'
import { listOrders, listReservations, listSubscribers } from '../../server/repo/staff.js'
import { recordsFor, signedInFunction, type StaffDeps } from '../../server/staff.js'

const Kind = z.enum(LIST_KINDS)

/**
 * GET /api/staff/list?kind=reservations|orders|subscribers: one of the staff view's three lists,
 * at most 200 rows, never cached. Reservations and orders are tonight's café night first, then
 * each later night, by time; past nights are left out. Sign-ups are newest first.
 * `{ tonight, rows, truncated }`, `truncated` true when more rows exist than were sent; 400 for any
 * other kind, 401 without a session. A demo session gets the demo's invented records and never a
 * real one; a real session never gets a demo record.
 */
export function list(deps: StaffDeps = {}) {
  return signedInFunction('/api/staff/list', 'GET', deps, async (call) => {
    const { req, res, now, session } = call
    const kind = Kind.safeParse(new URL(req.url ?? '/', 'http://localhost').searchParams.get('kind'))
    if (!kind.success) return fail(res, 400, MESSAGES.badRequest)

    const { pool, dataset } = recordsFor(session, call)
    const tonight = cafeNight(now)
    const { rows, truncated } =
      kind.data === 'reservations'
        ? await listReservations(pool, dataset, tonight)
        : kind.data === 'orders'
          ? await listOrders(pool, dataset, tonight)
          : await listSubscribers(pool, dataset)
    json(res, 200, { tonight, rows, truncated } satisfies StaffList<unknown>)
  })
}

export default list()
