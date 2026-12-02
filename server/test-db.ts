import { createHash, randomBytes } from 'node:crypto'
import pg from 'pg'
import { migrate } from '../scripts/migrate.js'

/*
 * The database tests' harness. Each test file gets a database of its own, created empty on the
 * Postgres that TEST_DATABASE_URL points at, migrated as the owner, and dropped afterwards.
 *
 * TEST_DATABASE_URL is a role that may create databases and roles (CI's service uses the image's
 * `postgres` superuser). It must point at this machine: the harness creates and drops databases
 * and sets role passwords, which it must never do to a shared or remote server. When it is not
 * set, the database tests skip and say so.
 *
 * Role passwords: the migrations create `umbrista_app` and `umbrista_demo` with no password (in
 * production Neon gets theirs out of band, plan Task 17). Here the harness gives them a throwaway
 * one, derived from TEST_DATABASE_URL so every test file in a run agrees on it, and never written
 * anywhere.
 *
 * In CI (CI=true) the variable is required: a missing service fails the run instead of skipping.
 */

export const SKIP_MESSAGE =
  'TEST_DATABASE_URL is not set: the database tests are skipped here. CI runs them on its Postgres 17 service.'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

/** A database suite's name, saying when and why it is skipped, so a skip is never mistaken for a pass. */
export function suiteName(name: string, url: string | null): string {
  return url ? name : `${name} (skipped: ${SKIP_MESSAGE})`
}

/**
 * The setup's advisory lock, so two test files never create roles or set passwords at once. An
 * advisory lock belongs to one database, so it is taken on TEST_DATABASE_URL's own database, the
 * one every test file's admin connection shares (never on the per-file databases).
 */
const SETUP_LOCK = 1_312_013

export type TestRole = 'owner' | 'umbrista_app' | 'umbrista_demo'

/** TEST_DATABASE_URL, or null if it is not set. Throws for any host but this machine. */
export function testDatabaseUrl(): string | null {
  const raw = process.env.TEST_DATABASE_URL
  // CI must run the database tests, never skip them into a pass.
  if (!raw && process.env.CI === 'true') throw new Error('TEST_DATABASE_URL must be set in CI.')
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('TEST_DATABASE_URL is not a connection URL.')
  }
  // pg reads `host` and `hostaddr` parameters over the URL's own host, so a local-looking URL could
  // still connect elsewhere.
  if ([...url.searchParams.keys()].some((key) => /^host(addr)?$/i.test(key))) {
    throw new Error('TEST_DATABASE_URL must not carry a host or hostaddr parameter.')
  }
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error('TEST_DATABASE_URL must point at localhost or 127.0.0.1: the tests create and drop databases.')
  }
  return raw
}

export interface TestDatabase {
  /** The migrations the first run applied, in order. */
  applied: string[]
  /** A client connected to the test database as the owner (the role in TEST_DATABASE_URL). */
  owner: pg.Client
  /** A connection URL for the test database as `role`. */
  url(role: TestRole): string
  /** Closes the owner's client and drops the database. */
  drop(): Promise<void>
}

function rolePassword(adminUrl: string): string {
  return createHash('sha256').update(`umbrista-test-role:${adminUrl}`).digest('hex')
}

/** Creates an empty database, migrates it, and gives the app and demo roles their test password. */
export async function createTestDatabase(): Promise<TestDatabase> {
  const adminUrl = testDatabaseUrl()
  if (!adminUrl) throw new Error(SKIP_MESSAGE)
  const name = `umbrista_test_${randomBytes(6).toString('hex')}`
  const password = rolePassword(adminUrl)

  const urlFor = (role: TestRole): string => {
    const url = new URL(adminUrl)
    url.pathname = `/${name}`
    if (role !== 'owner') {
      url.username = role
      url.password = password
    }
    return url.toString()
  }

  const admin = new pg.Client({ connectionString: adminUrl })
  await admin.connect()
  const owner = new pg.Client({ connectionString: urlFor('owner') })
  let applied: string[]
  await admin.query('select pg_advisory_lock($1)', [SETUP_LOCK])
  try {
    // The name is our own hex, so it is safe to put in the statement (CREATE DATABASE takes no parameters).
    await admin.query(`create database ${name}`)
    await owner.connect()
    applied = await migrate(owner)
    for (const role of ['umbrista_app', 'umbrista_demo']) {
      await admin.query(`alter role ${role} with password ${admin.escapeLiteral(password)}`)
    }
  } finally {
    await admin.query('select pg_advisory_unlock($1)', [SETUP_LOCK])
  }

  return {
    applied,
    owner,
    url: urlFor,
    async drop() {
      await owner.end()
      await admin.query(`drop database if exists ${name} with (force)`)
      await admin.end()
    },
  }
}

/** A Postgres error's SQLSTATE code, from a rejected query. */
export async function sqlState(query: Promise<unknown>): Promise<string | undefined> {
  try {
    await query
    return undefined
  } catch (error) {
    return (error as { code?: string }).code
  }
}

/** Postgres's code for a connection ended by the server, as `drop database ... with (force)` does. */
const ADMIN_SHUTDOWN = '57P01'

/** A connection's error: the server ending it as the database is dropped is expected, anything else is not. */
function expected(error: Error & { code?: string }): void {
  if (error.code !== ADMIN_SHUTDOWN) throw error
}

/**
 * A pool on the test database as `role`. pg's `end()` lets go of its connections before they have
 * finished closing, so dropping the database straight after can reach one as it closes; that one
 * error is expected, and ignored here rather than left uncaught. Any other connection error still
 * fails the run.
 */
export function testPool(db: TestDatabase, role: TestRole, max: number): pg.Pool {
  const pool = new pg.Pool({ connectionString: db.url(role), max })
  pool.on('error', expected)
  pool.on('connect', (client) => client.on('error', expected))
  return pool
}
