import { createHash, timingSafeEqual } from 'node:crypto'
import type pg from 'pg'
import { addNights, cafeNight } from '../../shared/hours.js'
import { pool } from '../../server/db.js'
import { seedDemo } from '../../server/demo.js'
import { MESSAGES, errorLabel, fail, noContent, type ApiRequest, type Reply } from '../../server/http.js'
import type { Queryable } from '../../server/ratelimit.js'

/*
 * The nightly job (plan Task 16), run by Vercel's cron once a day after closing (vercel.json).
 *
 * It re-seeds the staff demo, as the demo's role, and deletes what has passed the privacy notice's
 * retention, as the app's role: reservations and orders 30 days after their night (an order's lines
 * go with it), sessions (staff and demo) once they have ended, and rate-limit rows and repeat
 * protection keys after 24 hours. Sign-ups are kept until someone asks for theirs to be deleted.
 * It never runs with the owner's credentials. Running it twice is harmless.
 *
 * Each half is all or nothing: the re-seed is one transaction, and so are the deletes, so a failure
 * part way leaves the data as it was before that half began, never half deleted. Either half failing
 * makes the reply a generic 500 (Vercel's cron log shows the failed run), and the next night's run
 * does the whole of it again.
 *
 * Only Vercel's cron may run it: it sends `Authorization: Bearer <CRON_SECRET>`, and anything else
 * is 401, compared in constant time. Without a CRON_SECRET (unset, empty or too short to be one)
 * every request is 401: the job fails closed. The log says only how many rows it wrote and deleted.
 */

/** Reservations and orders are deleted this many café nights after their night. */
export const RETENTION_NIGHTS = 30

/** The shortest CRON_SECRET accepted; anything shorter refuses every request. */
const MIN_SECRET = 16

export interface NightlyDeps {
  now?: () => Date
  /** The app's pool: the real tables, for the deletes (one connection, for their transaction). */
  pool?: () => Pick<pg.Pool, 'connect'>
  /** The demo role's pool, for the re-seed (one connection, for its transaction). */
  demoPool?: () => Pick<pg.Pool, 'connect'>
}

/**
 * Whether an Authorization header carries the cron secret. Both sides are hashed first, so the
 * comparison takes the same time whatever was sent and however long it is.
 */
export function authorized(header: unknown, secret: string | undefined): boolean {
  if (typeof secret !== 'string' || secret.length < MIN_SECRET) return false
  if (typeof header !== 'string') return false
  const expected = createHash('sha256').update(`Bearer ${secret}`).digest()
  const given = createHash('sha256').update(header).digest()
  return timingSafeEqual(expected, given)
}

/** How many rows each delete removed. */
export interface Deleted {
  reservations: number
  orders: number
  sessions: number
  rateLimits: number
  idempotencyKeys: number
}

/**
 * Deletes the real data past its retention at `now`, in one transaction: every delete happens, or
 * (if any fails) none does. A night is kept for 30 café nights after it: on café night N, nights
 * before N − 30 go. The 24-hour and session checks use the database's clock, as the sweeps on each
 * request do. `client` must be one connection, never a pool.
 */
export async function deleteExpired(client: Queryable, now: Date): Promise<Deleted> {
  const before = addNights(cafeNight(now), -RETENTION_NIGHTS)
  await client.query('begin')
  try {
    const reservations = await client.query('delete from public.reservations where night < $1::date', [before])
    const orders = await client.query('delete from public.orders where night < $1::date', [before])
    const sessions = await client.query('delete from public.sessions where expires_at <= now()')
    const rateLimits = await client.query(`delete from public.rate_limits where window_start < now() - interval '24 hours'`)
    const idempotencyKeys = await client.query(`delete from public.idempotency_keys where created_at < now() - interval '24 hours'`)
    await client.query('commit')
    return {
      reservations: reservations.rowCount ?? 0,
      orders: orders.rowCount ?? 0,
      sessions: sessions.rowCount ?? 0,
      rateLimits: rateLimits.rowCount ?? 0,
      idempotencyKeys: idempotencyKeys.rowCount ?? 0,
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  }
}

/** GET /api/cron/nightly: re-seeds the demo and deletes expired data. 204; 401 without the secret. */
export function nightly(deps: NightlyDeps = {}) {
  const now = deps.now ?? (() => new Date())
  const app = deps.pool ?? (() => pool('app'))
  const demo = deps.demoPool ?? (() => pool('demo'))

  return async function handler(req: ApiRequest, res: Reply): Promise<void> {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return fail(res, 405, MESSAGES.method)
    }
    if (!authorized(req.headers.authorization, process.env.CRON_SECRET)) return fail(res, 401, MESSAGES.unauthorized)

    const at = now()
    let failed = false

    // The two halves are independent: a demo that cannot be reached must not stop the deletes the
    // privacy notice promises, and the other way round. Either failing makes the reply a 500, so
    // Vercel's cron log shows the run failed; the log names only the error's kind and code.
    try {
      const client = await demo().connect()
      try {
        const seeded = await seedDemo(client, at)
        console.log(`nightly: demo re-seeded with ${seeded.reservations} reservations, ${seeded.orders} orders and ${seeded.subscribers} sign-ups`)
      } finally {
        client.release()
      }
    } catch (error) {
      failed = true
      console.error(`nightly: the demo re-seed failed: ${errorLabel(error)}`)
    }

    try {
      const client = await app().connect()
      let deleted: Deleted
      try {
        deleted = await deleteExpired(client, at)
      } finally {
        client.release()
      }
      console.log(
        `nightly: deleted ${deleted.reservations} reservations, ${deleted.orders} orders, ${deleted.sessions} sessions, ` +
          `${deleted.rateLimits} rate-limit rows and ${deleted.idempotencyKeys} repeat-protection keys`,
      )
    } catch (error) {
      failed = true
      console.error(`nightly: the retention deletes failed: ${errorLabel(error)}`)
    }

    if (failed) return fail(res, 500, MESSAGES.server)
    noContent(res)
  }
}

export default nightly()
