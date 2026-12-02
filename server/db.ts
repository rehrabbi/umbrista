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
 */

export type PoolKind = 'app' | 'demo'

const ENV: Record<PoolKind, string> = { app: 'DATABASE_URL', demo: 'DEMO_DATABASE_URL' }

const pools = new Map<PoolKind, pg.Pool>()

/** The pool for `kind`, made on first use. Throws if its connection string is not set. */
export function pool(kind: PoolKind): pg.Pool {
  const existing = pools.get(kind)
  if (existing) return existing
  const name = ENV[kind]
  const connectionString = process.env[name]
  if (!connectionString) throw new Error(`${name} is not set`)
  const created = new pg.Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  })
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
