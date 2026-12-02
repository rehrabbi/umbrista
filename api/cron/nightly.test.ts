import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_MARKER, demoSeed } from '../../server/demo.js'
import { MESSAGES } from '../../server/http.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../../server/test-db.js'
import { call } from '../../server/test-http.js'
import { authorized, nightly } from './nightly.js'

/** Test only: a throwaway cron secret. */
const SECRET = 'test-only-cron-secret-'.padEnd(40, 'x')
/** 04:30 café time on Wednesday 2 December 2026, after closing: the café night ahead is 2 December. */
const NIGHTLY = new Date('2026-12-02T04:30:00Z')

const run = (handler: ReturnType<typeof nightly>, headers: Record<string, string> = {}, method = 'GET') =>
  call(handler, null, { method, key: null, url: '/api/cron/nightly', headers })

const bearer = (secret: string) => ({ authorization: `Bearer ${secret}` })

/** A made-up 64-hex-digit value: a token hash, a rate-limit key or a request hash. */
const hash = (n: number): string => n.toString(16).padStart(64, '0')

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('the cron secret check', () => {
  it('accepts exactly `Bearer <secret>`', () => {
    expect(authorized(`Bearer ${SECRET}`, SECRET)).toBe(true)
    for (const header of [undefined, '', SECRET, `bearer ${SECRET}`, `Bearer ${SECRET} `, `Bearer ${SECRET}x`, `Bearer ${SECRET.slice(1)}`, ['Bearer', SECRET]]) {
      expect(authorized(header, SECRET), JSON.stringify(header)).toBe(false)
    }
  })

  it('refuses everything when the secret is unset, empty or too short to be one', () => {
    for (const secret of [undefined, '', 'short']) {
      expect(authorized(`Bearer ${secret ?? ''}`, secret), String(secret)).toBe(false)
      expect(authorized('Bearer ', secret)).toBe(false)
      expect(authorized('Bearer undefined', secret)).toBe(false)
    }
  })
})

describe('GET /api/cron/nightly, refused before anything is done', () => {
  const app = { connect: vi.fn() }
  const demo = { connect: vi.fn() }
  const handler = nightly({ now: () => NIGHTLY, pool: () => app as unknown as pg.Pool, demoPool: () => demo as unknown as pg.Pool })

  afterEach(() => {
    expect(app.connect).not.toHaveBeenCalled()
    expect(demo.connect).not.toHaveBeenCalled()
  })

  it('takes GET only', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    expect(await run(handler, bearer(SECRET), 'POST')).toMatchObject({ status: 405, headers: { allow: 'GET' } })
  })

  it('answers 401 without the secret', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    expect(await run(handler)).toMatchObject({ status: 401, body: { error: MESSAGES.unauthorized } })
  })

  it('answers 401 with a wrong secret', async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    expect(await run(handler, bearer('not-the-secret-at-all-xxxxxxxxxxxxx'))).toMatchObject({ status: 401, body: { error: MESSAGES.unauthorized } })
    expect((await run(handler, { authorization: SECRET })).status).toBe(401)
  })

  it('fails closed with 401, never 500, when CRON_SECRET is unset or empty', async () => {
    vi.stubEnv('CRON_SECRET', '')
    expect(await run(handler, bearer(''))).toMatchObject({ status: 401, body: { error: MESSAGES.unauthorized } })
    expect((await run(handler, { authorization: 'Bearer ' })).status).toBe(401)
    vi.stubEnv('CRON_SECRET', undefined)
    expect((await run(handler, bearer('undefined'))).status).toBe(401)
    expect((await run(handler, { authorization: 'Bearer ' })).status).toBe(401)
  })
})

/**
 * A stand-in database connection that answers every query, except that `failOn` (a piece of SQL)
 * rejects with a Postgres error carrying `code`. Records each statement it was sent.
 */
function connection(failOn?: { sql: string; code: string }) {
  const sent: string[] = []
  const query = vi.fn(async (sql: string) => {
    sent.push(sql.trim().split(/\s+/).slice(0, 3).join(' '))
    if (failOn && sql.includes(failOn.sql)) {
      throw Object.assign(new Error(`canceling statement due to statement timeout: ${sql}`), { code: failOn.code })
    }
    return { rows: [], rowCount: 0 }
  })
  const client = { query, release: vi.fn() }
  return { sent, query, client, pool: () => ({ connect: vi.fn(async () => client) }) as unknown as pg.Pool }
}

describe('GET /api/cron/nightly, when part of it fails', () => {
  beforeEach(() => {
    vi.stubEnv('CRON_SECRET', SECRET)
  })

  it('still deletes when the demo cannot be reached, and answers a generic 500', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const app = connection()
    const demo = { connect: vi.fn(() => Promise.reject(Object.assign(new Error('password authentication failed for umbrista_demo'), { code: '28P01' }))) }
    const sent = await run(nightly({ now: () => NIGHTLY, pool: app.pool, demoPool: () => demo as unknown as pg.Pool }), bearer(SECRET))
    expect(sent).toMatchObject({ status: 500, body: { error: MESSAGES.server } })
    expect(app.sent).toHaveLength(7)
    expect(app.sent[0]).toBe('begin')
    expect(app.sent.at(-1)).toBe('commit')
    expect(log.mock.calls.join(' ')).toContain('28P01')
    expect(log.mock.calls.join(' ')).not.toContain('password')
  })

  it('still re-seeds when the deletes fail, deletes nothing at all, and answers a generic 500 with a code-only log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const out = vi.spyOn(console, 'log').mockImplementation(() => {})
    // The third delete (sessions) times out, after two have run inside the transaction.
    const app = connection({ sql: 'delete from public.sessions', code: '57014' })
    const demo = connection()
    const sent = await run(nightly({ now: () => NIGHTLY, pool: app.pool, demoPool: demo.pool }), bearer(SECRET))

    expect(sent).toMatchObject({ status: 500, body: { error: MESSAGES.server } })
    // The demo half ran and committed.
    expect(demo.sent[0]).toBe('begin')
    expect(demo.sent.at(-1)).toBe('commit')
    expect(demo.client.release).toHaveBeenCalled()
    // The deletes stopped at the failure and were rolled back as one: none of them stands.
    expect(app.sent).toEqual([
      'begin',
      'delete from public.reservations',
      'delete from public.orders',
      'delete from public.sessions',
      'rollback',
    ])
    expect(app.client.release).toHaveBeenCalled()
    // The log has the re-seed's counts and the failure's kind and code: no SQL, no data.
    const said = [...log.mock.calls, ...out.mock.calls].join(' ')
    expect(said).toContain('57014')
    expect(said).not.toMatch(/delete from|statement timeout|public\./)
    expect(out.mock.calls.join(' ')).toMatch(/demo re-seeded/)
    expect(out.mock.calls.join(' ')).not.toMatch(/deleted/)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('GET /api/cron/nightly', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let demo: pg.Pool
  const handler = () => nightly({ now: () => NIGHTLY, pool: () => app, demoPool: () => demo })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 2)
    demo = testPool(db, 'umbrista_demo', 2)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await demo?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    vi.stubEnv('CRON_SECRET', SECRET)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await db.owner.query(
      `delete from public.reservations; delete from public.orders; delete from public.subscribers;
       delete from public.sessions; delete from public.rate_limits; delete from public.idempotency_keys; delete from public.staff`,
    )
  })

  /** Real rows on each side of every retention line. */
  async function fill(): Promise<void> {
    // Tonight is 2 December, so the night of 2 November is the oldest kept (30 nights) and 1 November goes.
    await db.owner.query(
      `insert into public.reservations (code, night, arrives_at, party, name, phone) values
         ('UMB-DEAD22', '2026-11-01', '2026-11-01T22:00:00Z', 2, 'Old Guest', '912345678'),
         ('UMB-KEPT22', '2026-11-02', '2026-11-02T22:00:00Z', 2, 'Kept Guest', '912345678'),
         ('UMB-NEXT22', '2026-12-02', '2026-12-02T22:00:00Z', 2, 'Next Guest', '912345678')`,
    )
    const { rows } = await db.owner.query<{ id: string; code: string }>(
      `insert into public.orders (code, night, pickup_at, name, phone, total) values
         ('UMB-DEAD33', '2026-10-15', '2026-10-15T22:00:00Z', 'Old Guest', '912345678', 340),
         ('UMB-KEPT33', '2026-11-02', '2026-11-02T22:00:00Z', 'Kept Guest', '912345678', 340)
       returning id, code`,
    )
    for (const { id } of rows) {
      await db.owner.query(`insert into public.order_lines (order_id, line, item_id, name, qty, unit_price) values ($1, 1, 'fog-line', 'Fog Line', 1, 340)`, [id])
    }
    await db.owner.query(`insert into public.subscribers (email, created_at) values ('kept@example.com', now() - interval '400 days')`)
    const { rows: staff } = await db.owner.query<{ id: string }>(
      `insert into public.staff (email, name, password_hash) values ('mara@example.com', 'Mara', 'x') returning id`,
    )
    await db.owner.query(
      `insert into public.sessions (token_hash, staff_id, demo, expires_at) values
         ($1, $5, false, now() - interval '1 minute'),
         ($2, null, true, now() - interval '1 minute'),
         ($3, $5, false, now() + interval '6 days'),
         ($4, null, true, now() + interval '1 hour')`,
      [hash(1), hash(2), hash(3), hash(4), staff[0]?.id],
    )
    await db.owner.query(
      `insert into public.rate_limits (key, bucket, window_start, count) values
         ($1, 'orders', now() - interval '25 hours', 3),
         ($2, 'orders', now() - interval '23 hours', 1)`,
      [hash(5), hash(6)],
    )
    await db.owner.query(
      `insert into public.idempotency_keys (scope, key, status, body, request, created_at) values
         ('orders', 'old-key-0001', 201, '{}', $1, now() - interval '25 hours'),
         ('orders', 'new-key-0001', 201, '{}', $1, now() - interval '1 hour')`,
      [hash(7)],
    )
  }

  const column = async (sql: string) => (await db.owner.query(sql)).rows.map((row) => Object.values(row)[0])

  it('re-seeds the demo and deletes only what is past its retention: 204', async () => {
    await fill()
    await db.owner.query('delete from demo.order_lines; delete from demo.orders; delete from demo.reservations; delete from demo.subscribers')
    const sent = await run(handler(), bearer(SECRET))
    expect(sent.status).toBe(204)
    expect(sent.headers['cache-control']).toBe('no-store')

    // The demo equals the seed for the night ahead.
    const seed = demoSeed(NIGHTLY)
    expect(await column('select code from demo.reservations order by code')).toEqual(seed.reservations.map((r) => r.code).toSorted())
    expect(await column('select code from demo.orders order by code')).toEqual(seed.orders.map((o) => o.code).toSorted())
    expect(await column('select email from demo.subscribers order by email')).toEqual(seed.subscribers.map((s) => s.email).toSorted())
    expect(await column(`select to_char(night, 'YYYY-MM-DD') from demo.reservations where code = '${DEMO_MARKER}'`)).toEqual(['2026-12-02'])

    // The real rows past retention are gone; those inside it stay.
    expect(await column('select code from public.reservations order by code')).toEqual(['UMB-KEPT22', 'UMB-NEXT22'])
    expect(await column('select code from public.orders order by code')).toEqual(['UMB-KEPT33'])
    expect(await column('select count(*)::int from public.order_lines')).toEqual([1])
    expect(await column('select email from public.subscribers')).toEqual(['kept@example.com'])
    expect(await column('select token_hash from public.sessions order by token_hash')).toEqual([hash(3), hash(4)])
    expect(await column('select key from public.rate_limits')).toEqual([hash(6)])
    expect(await column('select key from public.idempotency_keys')).toEqual(['new-key-0001'])
  })

  it('puts back what a demo session changed', async () => {
    await run(handler(), bearer(SECRET))
    await db.owner.query(`update demo.reservations set status = 'seated', status_changed_at = now()`)
    await db.owner.query(`update demo.orders set status = 'collected', status_changed_at = now()`)
    expect((await run(handler(), bearer(SECRET))).status).toBe(204)
    expect(await column(`select distinct status from demo.reservations`)).toEqual(['booked'])
    expect(await column(`select distinct status from demo.orders`)).toEqual(['placed'])
    expect(await column(`select count(*)::int from demo.reservations where status_changed_at is not null`)).toEqual([0])
  })

  it('is harmless to run twice', async () => {
    await fill()
    expect((await run(handler(), bearer(SECRET))).status).toBe(204)
    const after = await column('select code from public.reservations order by code')
    expect((await run(handler(), bearer(SECRET))).status).toBe(204)
    expect(await column('select code from public.reservations order by code')).toEqual(after)
    expect(await column('select count(*)::int from demo.reservations')).toEqual([demoSeed(NIGHTLY).reservations.length])
  })

  it('does nothing at all without the secret', async () => {
    await fill()
    await db.owner.query(`update demo.reservations set status = 'seated'`)
    for (const headers of [{}, bearer('wrong-secret-xxxxxxxxxxxxxxxxxxxx')]) {
      expect((await run(handler(), headers)).status).toBe(401)
    }
    expect(await column('select count(*)::int from public.reservations')).toEqual([3])
    expect(await column('select count(*)::int from public.sessions')).toEqual([4])
  })

  it('logs only counts, never a name, phone number, email address or code', async () => {
    await fill()
    const out = vi.spyOn(console, 'log').mockImplementation(() => {})
    await run(handler(), bearer(SECRET))
    const said = out.mock.calls.join(' ')
    expect(said).toMatch(/deleted 1 reservations, 1 orders, 2 sessions, 1 rate-limit rows and 1 repeat-protection keys/)
    expect(said).not.toMatch(/Guest|912345678|example\.com|UMB-|555-01/)
  })
})
