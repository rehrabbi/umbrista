import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '../../server/http.js'
import type { Queryable } from '../../server/ratelimit.js'
import { hashToken } from '../../server/session.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../../server/test-db.js'
import { call } from '../../server/test-http.js'
import { SAME_SITE, addStaff, signedIn } from '../../server/test-staff.js'
import { update } from './update.js'

const UNKNOWN = '00000000-0000-4000-8000-000000000000'

const post = (handler: ReturnType<typeof update>, body: unknown, headers: Record<string, string>) =>
  call(handler, body, { key: null, url: '/api/staff/update', headers })

describe('POST /api/staff/update, refused before anything is read', () => {
  const db = { query: vi.fn() }
  const handler = update({ pool: () => db })

  it('takes POST only, from the site itself, with a session', async () => {
    expect((await call(handler, null, { method: 'GET', key: null })).status).toBe(405)
    const crossSite = await post(handler, { kind: 'orders', id: UNKNOWN, status: 'ready' }, { host: 'umbrista.example', origin: 'https://evil.example' })
    expect(crossSite).toMatchObject({ status: 403, body: { error: MESSAGES.crossSite } })
    const anonymous = await post(handler, { kind: 'orders', id: UNKNOWN, status: 'ready' }, { ...SAME_SITE })
    expect(anonymous).toMatchObject({ status: 401, body: { error: MESSAGES.unauthorized } })
    expect(db.query).not.toHaveBeenCalled()
  })
})

describe('POST /api/staff/update, an id that is not a UUID string', () => {
  it('answers 404 with the same body as a missing record, whatever the id is, and looks nothing up', async () => {
    // A stand-in database that knows one live staff session and nothing else.
    const query = vi.fn(async (sql: string) =>
      sql.includes('from public.sessions')
        ? { rows: [{ staff_id: '7d3b3a2e-6f1c-4b8e-9a51-0c2f3d4e5f60', demo: false }], rowCount: 1 }
        : { rows: [], rowCount: 0 },
    )
    const handler = update({ pool: () => ({ query }) as unknown as Queryable })
    const headers = { ...SAME_SITE, cookie: `__Host-umbrista_session=${'A'.repeat(43)}` }
    for (const id of ['not-a-uuid', 'x'.repeat(101), `${UNKNOWN}0`, 5, null, ['a'], { id: UNKNOWN }]) {
      const sent = await post(handler, { kind: 'orders', id, status: 'ready' }, headers)
      expect(sent, JSON.stringify(id)).toMatchObject({ status: 404, body: { error: MESSAGES.notFound } })
    }
    expect(query.mock.calls.every(([sql]) => sql.includes('from public.sessions'))).toBe(true)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('POST /api/staff/update', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let demoPool: pg.Pool
  let mara: string
  let teo: string
  let asMara: Record<string, string>
  let asTeo: Record<string, string>
  let reservation: string
  let order: string
  const handler = () => update({ pool: () => app, demoPool: () => demoPool })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 4)
    demoPool = testPool(db, 'umbrista_demo', 2)
    mara = await addStaff(db.owner)
    teo = await addStaff(db.owner, 'Teo Vale', 'teo@example.com')
    asMara = await signedIn(app, mara)
    asTeo = await signedIn(app, teo)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await demoPool?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.reservations; delete from public.orders')
    const booked = await db.owner.query<{ id: string }>(
      `insert into public.reservations (code, night, arrives_at, party, name, phone)
       values ('UMB-SEAT22', '2026-12-01', '2026-12-01T21:30:00Z', 2, 'Ines', '912345678') returning id`,
    )
    const placed = await db.owner.query<{ id: string }>(
      `insert into public.orders (code, night, pickup_at, name, phone, total)
       values ('UMB-READY2', '2026-12-01', '2026-12-01T22:00:00Z', 'Teo', '912345678', 340) returning id`,
    )
    reservation = booked.rows[0]!.id
    order = placed.rows[0]!.id
  })

  const record = async (table: 'reservations' | 'orders', id: string) =>
    (
      await db.owner.query<{ status: string; status_changed_by: string | null; status_changed_at: Date | null }>(
        `select status, status_changed_by, status_changed_at from public.${table} where id = $1`,
        [id],
      )
    ).rows[0]

  it('seats a reservation, writing who and when', async () => {
    const before = Date.now()
    const sent = await post(handler(), { kind: 'reservations', id: reservation, status: 'seated' }, asMara)
    expect(sent.status).toBe(204)
    const row = await record('reservations', reservation)
    expect(row).toMatchObject({ status: 'seated', status_changed_by: mara })
    expect(row?.status_changed_at?.getTime()).toBeGreaterThanOrEqual(before - 5_000)
    expect(row?.status_changed_at?.getTime()).toBeLessThanOrEqual(Date.now() + 5_000)
  })

  it('answers 204 for the status a record already has, and keeps who and when as they were', async () => {
    await post(handler(), { kind: 'reservations', id: reservation, status: 'seated' }, asMara)
    const first = await record('reservations', reservation)
    const again = await post(handler(), { kind: 'reservations', id: reservation, status: 'seated' }, asTeo)
    expect(again.status).toBe(204)
    expect(await record('reservations', reservation)).toEqual(first)
  })

  it('makes an order ready and then collected, each by whoever did it', async () => {
    expect((await post(handler(), { kind: 'orders', id: order, status: 'ready' }, asMara)).status).toBe(204)
    expect(await record('orders', order)).toMatchObject({ status: 'ready', status_changed_by: mara })
    expect((await post(handler(), { kind: 'orders', id: order, status: 'collected' }, asTeo)).status).toBe(204)
    expect(await record('orders', order)).toMatchObject({ status: 'collected', status_changed_by: teo })
  })

  it('lets an order be collected straight from placed', async () => {
    expect((await post(handler(), { kind: 'orders', id: order, status: 'collected' }, asMara)).status).toBe(204)
    expect(await record('orders', order)).toMatchObject({ status: 'collected', status_changed_by: mara })
  })

  it('never moves a status backwards', async () => {
    await post(handler(), { kind: 'orders', id: order, status: 'collected' }, asMara)
    const before = await record('orders', order)
    const back = await post(handler(), { kind: 'orders', id: order, status: 'ready' }, asTeo)
    expect(back).toMatchObject({ status: 422, body: { error: MESSAGES.invalid } })
    expect(await record('orders', order)).toEqual(before)
  })

  it('refuses a status the kind does not have with 422, and changes nothing', async () => {
    for (const [kind, status] of [
      ['reservations', 'ready'],
      ['reservations', 'booked'],
      ['orders', 'seated'],
      ['orders', 'placed'],
      ['orders', 'toString'],
    ] as const) {
      const id = kind === 'reservations' ? reservation : order
      expect(await post(handler(), { kind, id, status }, asMara), `${kind} ${status}`).toMatchObject({ status: 422 })
    }
    expect(await record('reservations', reservation)).toMatchObject({ status: 'booked', status_changed_by: null })
    expect(await record('orders', order)).toMatchObject({ status: 'placed', status_changed_by: null })
  })

  it('answers 404, the same way, for an id that is not a UUID and for one that is no record', async () => {
    const notUuid = await post(handler(), { kind: 'orders', id: 'not-a-uuid', status: 'ready' }, asMara)
    const missing = await post(handler(), { kind: 'orders', id: UNKNOWN, status: 'ready' }, asMara)
    const wrongKind = await post(handler(), { kind: 'orders', id: reservation, status: 'ready' }, asMara)
    expect(notUuid).toMatchObject({ status: 404, body: { error: MESSAGES.notFound } })
    expect(missing.body).toEqual(notUuid.body)
    expect(wrongKind).toMatchObject({ status: 404 })
  })

  it('refuses a body it cannot use with 400', async () => {
    for (const body of [{ kind: 'subscribers', id: order, status: 'ready' }, { kind: 'orders', id: order }, { kind: 'orders', id: order, status: 'ready', by: teo }]) {
      expect((await post(handler(), body, asMara)).status).toBe(400)
    }
  })

  it('needs a live session: an expired one changes nothing', async () => {
    const expired = await signedIn(app, mara)
    await db.owner.query(`update public.sessions set expires_at = now() - interval '1 second' where token_hash = $1`, [
      hashToken(expired.cookie?.split('=')[1] ?? ''),
    ])
    expect((await post(handler(), { kind: 'orders', id: order, status: 'ready' }, expired)).status).toBe(401)
    expect(await record('orders', order)).toMatchObject({ status: 'placed' })
  })

  it('lets a demo session change no real record: the same 404 as a missing one', async () => {
    const demo = await signedIn(app, null)
    const sent = await post(handler(), { kind: 'orders', id: order, status: 'ready' }, demo)
    expect(sent).toMatchObject({ status: 404, body: { error: MESSAGES.notFound } })
    expect(await record('orders', order)).toMatchObject({ status: 'placed', status_changed_by: null, status_changed_at: null })
  })
})
