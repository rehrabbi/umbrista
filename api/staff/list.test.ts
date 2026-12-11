import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '../../server/http.js'
import type { Queryable } from '../../server/ratelimit.js'
import { hashToken } from '../../server/session.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../../server/test-db.js'
import { call } from '../../server/test-http.js'
import { addStaff, signedIn } from '../../server/test-staff.js'
import { list } from './list.js'

/** 21:05 café time on Tuesday 1 December 2026: tonight is the night of 1 December. */
const EVENING = new Date('2026-12-01T21:05:00Z')

const get = (handler: ReturnType<typeof list>, kind: string, headers: Record<string, string> = {}) =>
  call(handler, null, { method: 'GET', key: null, url: `/api/staff/list?kind=${kind}`, headers })

describe('GET /api/staff/list, without a session', () => {
  it('takes GET only', async () => {
    const sent = await call(list({ pool: () => ({ query: vi.fn() }) }), {}, { key: null, url: '/api/staff/list?kind=orders' })
    expect(sent).toMatchObject({ status: 405, headers: { allow: 'GET' } })
  })

  it('answers 401 without a session, and asks the database nothing', async () => {
    const db = { query: vi.fn() }
    expect(await get(list({ pool: () => db }), 'reservations')).toMatchObject({ status: 401, body: { error: MESSAGES.unauthorized } })
    expect(db.query).not.toHaveBeenCalled()
  })
})

/** A stand-in database with a live staff session and `count` sign-ups. */
function database(count: number): Queryable {
  const at = new Date('2026-11-30T10:00:00Z')
  const query = vi.fn(async (sql: string) => {
    if (sql.includes('from public.sessions')) return { rows: [{ staff_id: '7d3b3a2e-6f1c-4b8e-9a51-0c2f3d4e5f60', demo: false }] }
    return { rows: Array.from({ length: count }, (_, n) => ({ id: `s${n}`, email: `guest${n}@example.com`, created_at: at })) }
  })
  return { query } as unknown as Queryable
}

describe('GET /api/staff/list, when the list is cut (audit L8)', () => {
  const cookie = { cookie: `__Host-umbrista_session=${'A'.repeat(43)}` }

  it('passes truncated through: true, with the first 200, when there were more', async () => {
    const sent = await get(list({ now: () => EVENING, pool: () => database(201) }), 'subscribers', cookie)
    expect(sent.status).toBe(200)
    const body = sent.body as { truncated: boolean; rows: unknown[] }
    expect(body.truncated).toBe(true)
    expect(body.rows).toHaveLength(200)
  })

  it('passes truncated through: false, when every row was sent', async () => {
    const sent = await get(list({ now: () => EVENING, pool: () => database(200) }), 'subscribers', cookie)
    expect(sent.body).toMatchObject({ tonight: '2026-12-01', truncated: false })
    expect((sent.body as { rows: unknown[] }).rows).toHaveLength(200)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('GET /api/staff/list', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let demo: pg.Pool
  let headers: Record<string, string>
  const handler = () => list({ now: () => EVENING, pool: () => app, demoPool: () => demo })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 4)
    demo = testPool(db, 'umbrista_demo', 2)
    headers = await signedIn(app, await addStaff(db.owner))
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await demo?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.reservations; delete from public.orders; delete from public.subscribers')
  })

  it('needs a session, and refuses an expired one', async () => {
    expect((await get(handler(), 'reservations')).status).toBe(401)
    const expired = await signedIn(app, await addStaff(db.owner, 'Teo Vale', 'teo@example.com'))
    await db.owner.query(`update public.sessions set expires_at = now() - interval '1 second' where token_hash = $1`, [
      hashToken(expired.cookie?.split('=')[1] ?? ''),
    ])
    expect((await get(handler(), 'orders', expired)).status).toBe(401)
  })

  it('refuses a kind it does not have with 400', async () => {
    for (const kind of ['', 'staff', 'sessions', 'reservations%27']) {
      expect((await get(handler(), kind, headers)).status, kind).toBe(400)
    }
  })

  it('lists reservations from tonight on, tonight first and by time, never past nights', async () => {
    await db.owner.query(
      `insert into public.reservations (code, night, arrives_at, party, name, phone) values
         ('UMB-PAST22', '2026-11-30', '2026-11-30T21:00:00Z', 2, 'Past', '912345678'),
         ('UMB-DARK22', '2026-12-01', '2026-12-02T01:30:00Z', 4, 'Late', '912345678'),
         ('UMB-NEXT22', '2026-12-03', '2026-12-03T20:00:00Z', 2, 'Next', '912345678'),
         ('UMB-FAST22', '2026-12-01', '2026-12-01T21:30:00Z', 3, 'Soon', '+351 912 345 678')`,
    )
    const sent = await get(handler(), 'reservations', headers)
    expect(sent.status).toBe(200)
    expect(sent.headers['cache-control']).toBe('no-store')
    const body = sent.body as { tonight: string; rows: { code: string }[]; truncated: boolean }
    expect(body.tonight).toBe('2026-12-01')
    expect(body.truncated).toBe(false)
    expect(body.rows.map((row) => row.code)).toEqual(['UMB-FAST22', 'UMB-DARK22', 'UMB-NEXT22'])
    expect(body.rows[0]).toEqual({
      id: expect.any(String),
      code: 'UMB-FAST22',
      night: '2026-12-01',
      arrivesAt: '2026-12-01T21:30:00.000Z',
      party: 3,
      name: 'Soon',
      phone: '+351 912 345 678',
      status: 'booked',
    })
  })

  it('lists orders from tonight on with their lines, by pickup time', async () => {
    const { rows } = await db.owner.query<{ id: string; code: string }>(
      `insert into public.orders (code, night, pickup_at, name, phone, total) values
         ('UMB-CAFE22', '2026-12-01', '2026-12-01T23:00:00Z', 'Ines', '912345678', 680),
         ('UMB-BREW22', '2026-12-01', '2026-12-01T22:00:00Z', 'Teo', '912345678', 340),
         ('UMB-GHST22', '2026-11-30', '2026-11-30T22:00:00Z', 'Old', '912345678', 340)
       returning id, code`,
    )
    const id = (code: string) => rows.find((row) => row.code === code)?.id
    await db.owner.query(
      `insert into public.order_lines (order_id, line, item_id, name, options, qty, unit_price) values
         ($1, 1, 'fog-line', 'Fog Line', null, 1, 340),
         ($1, 2, 'custom', 'Small hours', '{"beans":"sidamo"}', 1, 340),
         ($2, 1, 'fog-line', 'Fog Line', null, 1, 340)`,
      [id('UMB-CAFE22'), id('UMB-BREW22')],
    )
    const sent = await get(handler(), 'orders', headers)
    const body = sent.body as { rows: { code: string; lines: unknown; total: number; status: string; pickupAt: string }[] }
    expect(body.rows.map((row) => row.code)).toEqual(['UMB-BREW22', 'UMB-CAFE22'])
    expect(body.rows[1]).toMatchObject({
      total: 680,
      status: 'placed',
      pickupAt: '2026-12-01T23:00:00.000Z',
      lines: [
        { name: 'Fog Line', qty: 1 },
        { name: 'Small hours', qty: 1 },
      ],
    })
  })

  it('lists the sign-ups newest first, at most 200, and says when there were more', async () => {
    await db.owner.query(
      `insert into public.subscribers (email, created_at)
       select 'guest' || n || '@example.com', now() - make_interval(mins => n) from generate_series(1, 205) as n`,
    )
    const sent = await get(handler(), 'subscribers', headers)
    const body = sent.body as { rows: { email: string; joinedAt: string }[]; truncated: boolean }
    expect(body.truncated).toBe(true)
    expect(body.rows).toHaveLength(200)
    expect(body.rows[0]?.email).toBe('guest1@example.com')
    expect(body.rows[199]?.email).toBe('guest200@example.com')
  })

  it('gives a demo session no real records', async () => {
    await db.owner.query(`insert into public.subscribers (email) values ('real@example.com')`)
    const asDemo = await signedIn(app, null)
    const sent = await get(handler(), 'subscribers', asDemo)
    expect(sent.status).toBe(200)
    expect(JSON.stringify(sent.body)).not.toContain('real@example.com')
  })
})
