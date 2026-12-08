import pg from 'pg'

/*
 * The database pools. Two roles, two connection strings, never mixed:
 *
 * - `app`, from DATABASE_URL: the role `umbrista_app`, which reads and writes the real tables in
 *   `public` and has no access to the `demo` schema at all;
 * - `demo`, from DEMO_DATABASE_URL: the role `umbrista_demo`, which has only the `demo` tables and
 *   no privilege on any table or function in `public` (sessions are read through `app`), so a bug
 *   in a staff function in a demo session cannot reach real data.
 *
 * Migrations run as the owner role instead (scripts/migrate.ts), never through these pools. On
 * Vercel each function instance keeps its pool between requests, so the pools are small; Neon's
 * pooled connection string does the rest.
 *
 * Each pool checks, before it hands out its first connection, that it is connected as its own
 * role (security audit L5). A connection string pasted into the wrong variable, the owner's say,
 * would otherwise work and silently drop every grant the migrations set up. On a mismatch every
 * query fails with "wrong database role", which the functions answer with their generic 500; the
 * error never names the role or the connection string.
 */

export type PoolKind = 'app' | 'demo'

const ENV: Record<PoolKind, string> = { app: 'DATABASE_URL', demo: 'DEMO_DATABASE_URL' }

/** The only role each pool may connect as. */
export const ROLE: Record<PoolKind, string> = { app: 'umbrista_app', demo: 'umbrista_demo' }

/** A pool is connected as some role other than its own. Neither the message nor the log names it. */
export class WrongDatabaseRole extends Error {
  constructor() {
    super('wrong database role')
    this.name = 'WrongDatabaseRole'
  }
}

/** What checkRole needs from a pool: Pool.query also goes through connect. */
export type Connecting = Pick<pg.Pool, 'connect'>

type Callback = (error: Error | undefined, client?: pg.PoolClient, done?: (release?: unknown) => void) => void

/**
 * How long the role check may wait for its answer. Without it, a connection that dies silently
 * mid-check would leave the check pending, and every later request on the instance waiting on it.
 */
export const CHECK_TIMEOUT_MS = 5_000

/** The check itself; pg's `query_timeout` rejects it once CHECK_TIMEOUT_MS has passed. */
const WHO_AM_I: pg.QueryConfig & { query_timeout: number } = { text: 'select current_user', query_timeout: CHECK_TIMEOUT_MS }

/**
 * Makes `target` hand out no connection, to `connect()` or to `query()` (which pg runs through
 * `connect`), until one `select current_user` has returned `role`. The answer is kept for the
 * pool's life: a right role is checked once, a wrong one refuses every later use. A check that
 * could not run (a dropped connection, or no answer within CHECK_TIMEOUT_MS) is tried again on the
 * next use, and its connection is destroyed rather than returned to the pool. Callers that arrive
 * while the check runs share it.
 */
export function checkRole<P extends Connecting>(target: P, role: string): P {
  const connect = target.connect.bind(target) as { (): Promise<pg.PoolClient>; (callback: Callback): void }
  let checked: Promise<void> | undefined

  const check = (): Promise<void> => {
    checked ??= (async () => {
      const client = await connect()
      let user: unknown
      try {
        const { rows } = await client.query<{ current_user: string }>(WHO_AM_I)
        user = rows[0]?.current_user
      } catch (error) {
        // Released with its error, pg destroys the connection instead of keeping it idle.
        client.release(error instanceof Error ? error : true)
        throw error
      }
      client.release()
      if (user !== role) throw new WrongDatabaseRole()
    })().catch((error: unknown) => {
      if (!(error instanceof WrongDatabaseRole)) checked = undefined
      throw error
    })
    return checked
  }

  function guarded(): Promise<pg.PoolClient>
  function guarded(callback: Callback): void
  function guarded(callback?: Callback): Promise<pg.PoolClient> | void {
    if (!callback) return check().then(() => connect())
    check().then(
      () => connect(callback),
      (error: unknown) => callback(error instanceof Error ? error : new Error(String(error))),
    )
  }
  target.connect = guarded as P['connect']
  return target
}

const pools = new Map<PoolKind, pg.Pool>()

/** The pool for `kind`, made on first use. Throws if its connection string is not set. */
export function pool(kind: PoolKind): pg.Pool {
  const existing = pools.get(kind)
  if (existing) return existing
  const name = ENV[kind]
  const connectionString = process.env[name]
  if (!connectionString) throw new Error(`${name} is not set`)
  const created = checkRole(
    new pg.Pool({
      connectionString,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    }),
    ROLE[kind],
  )
  // An idle connection the server drops must not crash the function; the next query reconnects.
  // It is logged (the function's own log, never a reply) so a pattern of drops can be seen.
  created.on('error', (error) => {
    console.error(`Idle ${kind} database connection failed: ${error.message}`)
  })
  pools.set(kind, created)
  return created
}

/** Closes every pool (tests and scripts, so the process can exit). */
export async function closePools(): Promise<void> {
  const open = [...pools.values()]
  pools.clear()
  await Promise.all(open.map((p) => p.end()))
}
