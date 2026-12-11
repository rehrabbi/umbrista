import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_MARKER, demoSeed, seedDemo } from '../../server/demo.js'
import { MESSAGES } from '../../server/http.js'
import type { Queryable } from '../../server/ratelimit.js'
import { hashToken } from '../../server/session.js'
import type { DemoQueryable } from '../../server/staff.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../../server/test-db.js'
import { call } from '../../server/test-http.js'
import { SAME_SITE, addStaff, signedIn } from '../../server/test-staff.js'
import { demo } from './demo.js'
import { list } from './list.js'
import { me } from './me.js'
import { update } from './update.js'

const TEST_SECRET = 'test-only-'.padEnd(48, 'x')
/** 21:05 café time on Tuesday 1 December 2026: tonight is the night of 1 December. */
const EVENING = new Date('2026-12-01T21:05:00Z')

const COOKIE = /^__Host-umbrista_session=([A-Za-z0-9_-]{43}); HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=7200$/

const start = (handler: ReturnType<typeof demo>, options: Parameters<typeof call>[2] = {}) =>
  call(handler, {}, { key: null, url: '/api/staff/demo', headers: { ...SAME_SITE }, ...options })

beforeEach(() => {
  vi.stubEnv('RATE_LIMIT_SECRET', TEST_SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

/**
 * A stand-in app database: the rate limit, at the `count`th call of the window (the first by
 * default), and any other query done.
 */
function appDatabase(count = 1) {
  const query = vi.fn(async (sql: string, _params?: unknown[]) => {
    if (sql.includes('rate_limits')) return { rows: [{ count, retry_after: 1200 }], rowCount: 1 }
    return { rows: [], rowCount: 1 }
  })
  return { query, pool: () => ({ query }) as unknown as Queryable }
}

/** A stand-in demo database whose seed is current for tonight, so nothing is re-seeded. */
function currentDemo() {
  const query = vi.fn(async () => ({ rows: [{ '?column?': 1 }], rowCount: 1 }))
  const client = { query, release: vi.fn() }
  const connect = vi.fn(async () => client)
  return { query, connect, pool: () => ({ connect, query }) as unknown as DemoQueryable }
}

/** A demo database that cannot be reached. */
const unreachable = () => ({ connect: () => Promise.reject(new Error('DEMO_DATABASE_URL is not set')) }) as unknown as DemoQueryable

describe('POST /api/staff/demo, refused before anything is read', () => {
  const app = appDatabase()
  const demoDb = currentDemo()
  const handler = demo({ pool: app.pool, demoPool: demoDb.pool })

  afterEach(() => {
    expect(app.query).not.toHaveBeenCalled()
    expect(demoDb.query).not.toHaveBeenCalled()
  })

  it('takes POST only', async () => {
    expect(await start(handler, { method: 'GET' })).toMatchObject({ status: 405, headers: { allow: 'POST' } })
  })

  it('refuses a request from another site with 403', async () => {
    const sent = await start(handler, { headers: { host: 'umbrista.example', origin: 'https://evil.example' } })
    expect(sent).toMatchObject({ status: 403, body: { error: MESSAGES.crossSite } })
    expect(sent.headers['set-cookie']).toBeUndefined()
  })

  it('needs a JSON body, so a plain cross-site form cannot start one', async () => {
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x']) {
      const sent = await start(handler, { headers: { ...SAME_SITE, 'content-type': type } })
      expect(sent, type).toMatchObject({ status: 400, body: { error: MESSAGES.badRequest } })
      expect(sent.headers['set-cookie'], type).toBeUndefined()
    }
  })
})

describe('POST /api/staff/demo', () => {
  it('starts a demo session with no staff member, for 2 hours: 204 and the cookie', async () => {
    const app = appDatabase()
    const sent = await start(demo({ pool: app.pool, demoPool: currentDemo().pool }))
    expect(sent.status).toBe(204)
    expect(sent.headers['cache-control']).toBe('no-store')
    expect(sent.headers['set-cookie']).toMatch(COOKIE)
    const [, token] = COOKIE.exec(sent.headers['set-cookie'] ?? '') ?? []
    const insert = app.query.mock.calls.find(([sql]) => sql.includes('insert into public.sessions'))
    expect(insert?.[1]).toEqual([hashToken(token ?? ''), null, true, 7200])
    const limit = app.query.mock.calls.find(([sql]) => sql.includes('rate_limits'))
    expect(limit?.[1]?.slice(1)).toEqual(['staff-demo', 3600, 3600])
  })

  it('does no demo work when the visitor has started too many: no seed, no session, no ended session', async () => {
    const app = appDatabase(21)
    const demoDb = currentDemo()
    const sent = await start(demo({ pool: app.pool, demoPool: demoDb.pool }), { headers: { ...SAME_SITE, cookie: `__Host-umbrista_session=${'A'.repeat(43)}` } })
    expect(sent).toMatchObject({ status: 429, body: { error: MESSAGES.tooMany }, headers: { 'retry-after': '1200' } })
    expect(sent.headers['set-cookie']).toBeUndefined()
    expect(demoDb.connect).not.toHaveBeenCalled()
    expect(demoDb.query).not.toHaveBeenCalled()
    // The rate limit and its sweep, and nothing about sessions.
    expect(app.query.mock.calls.every(([sql]) => sql.includes('rate_limits'))).toBe(true)
  })

  it('answers a generic 500 and starts nothing when the demo cannot be reached', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = appDatabase()
    const sent = await start(demo({ pool: app.pool, demoPool: unreachable }))
    expect(sent).toMatchObject({ status: 500, body: { error: MESSAGES.server } })
    expect(sent.headers['set-cookie']).toBeUndefined()
    expect(app.query.mock.calls.some(([sql]) => sql.includes('insert into public.sessions'))).toBe(false)
    log.mockRestore()
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('the staff demo, against the database', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let demoPool: pg.Pool
  let asStaff: Record<string, string>
  let staffId: string
  const deps = () => ({ now: () => EVENING, pool: () => app, demoPool: () => demoPool })

  /** The real records the tests try to reach from the demo. */
  let realReservation: string
  let realOrder: string

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 4)
    demoPool = testPool(db, 'umbrista_demo', 3)
    staffId = await addStaff(db.owner)
    asStaff = await signedIn(app, staffId)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await demoPool?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.reservations; delete from public.orders; delete from public.subscribers; delete from public.rate_limits')
    const reserved = await db.owner.query<{ id: string }>(
      `insert into public.reservations (code, night, arrives_at, party, name, phone)
       values ('UMB-REAX22', '2026-12-01', '2026-12-01T21:30:00Z', 2, 'Real Guest', '912345678') returning id`,
    )
    const ordered = await db.owner.query<{ id: string }>(
      `insert into public.orders (code, night, pickup_at, name, phone, total)
       values ('UMB-REAX33', '2026-12-01', '2026-12-01T22:00:00Z', 'Real Guest', '912345678', 340) returning id`,
    )
    await db.owner.query(`insert into public.subscribers (email) values ('real@example.com')`)
    realReservation = reserved.rows[0]!.id
    realOrder = ordered.rows[0]!.id
    const client = await demoPool.connect()
    try {
      await seedDemo(client, EVENING)
    } finally {
      client.release()
    }
  })

  /** A new demo session, started through the function. Returns the headers of a request with its cookie. */
  async function startDemo(ip = '203.0.113.7'): Promise<Record<string, string>> {
    const sent = await start(demo(deps()), { ip })
    expect(sent.status).toBe(204)
    const [, token] = COOKIE.exec(sent.headers['set-cookie'] ?? '') ?? []
    return { ...SAME_SITE, cookie: `__Host-umbrista_session=${token}` }
  }

  const get = (kind: string, headers: Record<string, string>) =>
    call(list(deps()), null, { method: 'GET', key: null, url: `/api/staff/list?kind=${kind}`, headers })
  const post = (body: unknown, headers: Record<string, string>) => call(update(deps()), body, { key: null, url: '/api/staff/update', headers })

  const realRow = async (table: 'reservations' | 'orders', id: string) =>
    (await db.owner.query(`select status, status_changed_at, status_changed_by from public.${table} where id = $1`, [id])).rows[0]
  const demoRow = async (table: 'reservations' | 'orders', code: string) =>
    (await db.owner.query(`select id, status, status_changed_at, status_changed_by from demo.${table} where code = $1`, [code])).rows[0]

  it('stores the demo session with no staff member, ending in 2 hours', async () => {
    const headers = await startDemo()
    const token = headers.cookie?.split('=')[1] ?? ''
    const { rows } = await db.owner.query<{ staff_id: string | null; demo: boolean; seconds: number }>(
      `select staff_id, demo, extract(epoch from expires_at - created_at)::int as seconds from public.sessions where token_hash = $1`,
      [hashToken(token)],
    )
    expect(rows).toEqual([{ staff_id: null, demo: true, seconds: 7200 }])
    const who = await call(me(deps()), null, { method: 'GET', key: null, headers })
    expect(who).toMatchObject({ status: 200, body: { demo: true, name: 'Demo' } })
  })

  it('shows a demo session only the seed’s records, never a real one', async () => {
    const headers = await startDemo()
    const seed = demoSeed(EVENING)

    const reservations = await get('reservations', headers)
    expect(reservations.status).toBe(200)
    const codes = (reservations.body as { rows: { code: string }[] }).rows.map((row) => row.code)
    expect(codes.toSorted()).toEqual(seed.reservations.map((r) => r.code).toSorted())

    const orders = (await get('orders', headers)).body as { rows: { code: string; lines: unknown[] }[] }
    expect(orders.rows.map((row) => row.code).toSorted()).toEqual(seed.orders.map((o) => o.code).toSorted())
    expect(orders.rows.every((row) => row.lines.length > 0)).toBe(true)

    const subscribers = (await get('subscribers', headers)).body as { rows: { email: string }[] }
    expect(subscribers.rows.map((row) => row.email).toSorted()).toEqual(seed.subscribers.map((s) => s.email).toSorted())

    for (const kind of ['reservations', 'orders', 'subscribers']) {
      const body = JSON.stringify((await get(kind, headers)).body)
      expect(body, kind).not.toMatch(/UMB-REAX|Real Guest|real@example\.com/)
    }
  })

  it('answers a demo session that sends a real record’s id with 404, and changes nothing (Review Focus 5)', async () => {
    const headers = await startDemo()
    const reservationBefore = await realRow('reservations', realReservation)
    const orderBefore = await realRow('orders', realOrder)

    const seat = await post({ kind: 'reservations', id: realReservation, status: 'seated' }, headers)
    expect(seat).toMatchObject({ status: 404, body: { error: MESSAGES.notFound } })
    const ready = await post({ kind: 'orders', id: realOrder, status: 'ready' }, headers)
    expect(ready).toMatchObject({ status: 404, body: { error: MESSAGES.notFound } })
    const collected = await post({ kind: 'orders', id: realOrder, status: 'collected' }, headers)
    expect(collected.status).toBe(404)

    expect(await realRow('reservations', realReservation)).toEqual(reservationBefore)
    expect(await realRow('orders', realOrder)).toEqual(orderBefore)
    expect(reservationBefore).toMatchObject({ status: 'booked', status_changed_at: null, status_changed_by: null })
  })

  it('lets a demo session seat a demo table and ready a demo order, with no staff member as who', async () => {
    const headers = await startDemo()
    const orderCode = demoSeed(EVENING).orders[0]!.code
    const table = await demoRow('reservations', DEMO_MARKER)
    const order = await demoRow('orders', orderCode)

    expect((await post({ kind: 'reservations', id: table.id, status: 'seated' }, headers)).status).toBe(204)
    expect((await post({ kind: 'orders', id: order.id, status: 'ready' }, headers)).status).toBe(204)
    expect(await demoRow('reservations', DEMO_MARKER)).toMatchObject({ status: 'seated', status_changed_by: null })
    expect((await demoRow('reservations', DEMO_MARKER)).status_changed_at).toBeInstanceOf(Date)
    expect(await demoRow('orders', orderCode)).toMatchObject({ status: 'ready', status_changed_by: null })

    // Nothing moves backwards in the demo either.
    expect((await post({ kind: 'orders', id: order.id, status: 'ready' }, headers)).status).toBe(204)
    await post({ kind: 'orders', id: order.id, status: 'collected' }, headers)
    expect((await post({ kind: 'orders', id: order.id, status: 'ready' }, headers)).status).toBe(422)

    // And the real records are as they were.
    expect(await realRow('reservations', realReservation)).toMatchObject({ status: 'booked', status_changed_at: null })
    expect(await realRow('orders', realOrder)).toMatchObject({ status: 'placed', status_changed_at: null })
  })

  it('never shows a real staff session a demo record, nor lets it change one', async () => {
    for (const kind of ['reservations', 'orders', 'subscribers']) {
      const sent = await get(kind, asStaff)
      expect(sent.status, kind).toBe(200)
      expect(JSON.stringify(sent.body), kind).not.toMatch(/UMB-DEM|555-01|night\.owl@example\.com/)
    }
    const codes = ((await get('reservations', asStaff)).body as { rows: { code: string }[] }).rows.map((row) => row.code)
    expect(codes).toEqual(['UMB-REAX22'])

    const table = await demoRow('reservations', DEMO_MARKER)
    const sent = await post({ kind: 'reservations', id: table.id, status: 'seated' }, asStaff)
    expect(sent).toMatchObject({ status: 404, body: { error: MESSAGES.notFound } })
    expect(await demoRow('reservations', DEMO_MARKER)).toMatchObject({ status: 'booked', status_changed_at: null })
  })

  it('re-seeds a demo that has drifted from tonight before the session starts', async () => {
    await db.owner.query('delete from demo.order_lines; delete from demo.orders; delete from demo.reservations; delete from demo.subscribers')
    const headers = await startDemo()
    const codes = ((await get('reservations', headers)).body as { rows: { code: string }[] }).rows.map((row) => row.code)
    expect(codes).toContain(DEMO_MARKER)
  })

  it('ends the session the browser already had, as its cookie is replaced', async () => {
    const before = await signedIn(app, staffId)
    const sent = await start(demo(deps()), { headers: before })
    expect(sent.status).toBe(204)
    const token = before.cookie?.split('=')[1] ?? ''
    expect((await db.owner.query('select 1 from public.sessions where token_hash = $1', [hashToken(token)])).rows).toEqual([])
  })

  it('refuses the 21st demo start in an hour from one visitor with 429', async () => {
    const ip = '198.51.100.44'
    for (let n = 0; n < 20; n++) {
      expect((await start(demo(deps()), { ip })).status, `start ${n + 1}`).toBe(204)
    }
    const twentyFirst = await start(demo(deps()), { ip })
    expect(twentyFirst).toMatchObject({ status: 429, body: { error: MESSAGES.tooMany } })
    expect(twentyFirst.headers['set-cookie']).toBeUndefined()
    const wait = Number(twentyFirst.headers['retry-after'])
    expect(wait).toBeGreaterThan(3000)
    expect(wait).toBeLessThanOrEqual(3600)
    // Another visitor is counted on their own.
    expect((await start(demo(deps()), { ip: '198.51.100.45' })).status).toBe(204)
    const { rows } = await db.owner.query<{ bucket: string; count: number }>(`select bucket, count from public.rate_limits order by count desc limit 1`)
    expect(rows).toEqual([{ bucket: 'staff-demo', count: 21 }])
  })
})
