import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOKING_MESSAGES } from '../shared/booking.js'
import { isCode } from '../shared/codes.js'
import { MENU } from '../shared/menu.js'
import { MESSAGES } from '../server/http.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../server/test-db.js'
import { call } from '../server/test-http.js'
import { orders } from './orders.js'

const TEST_SECRET = 'test-only-'.padEnd(48, 'x')
/** 00:20 café time on 2 December 2026: still the café night of 1 December. */
const AFTER_MIDNIGHT = new Date('2026-12-02T00:20:00Z')
const BREW = { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'oat', name: 'Small hours' }
const ORDER = {
  pickup: '01:30',
  name: 'Ines Duarte',
  phone: '912 345 678',
  lines: [
    { kind: 'item', id: 'fog-line', qty: 2 },
    { kind: 'custom', brew: BREW, qty: 1 },
  ],
}
/** Fog Line 3.40 twice, and the brew: lungo 3.00, Sidamo 0.60, oat milk 1.00. */
const TOTAL = 340 * 2 + 460

function offline() {
  return {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
    connect: vi.fn().mockRejectedValue(new Error('no database here')),
  }
}

beforeEach(() => {
  vi.stubEnv('RATE_LIMIT_SECRET', TEST_SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/orders, refused before anything is stored', () => {
  const database = offline()
  const handler = orders({ now: () => AFTER_MIDNIGHT, pool: () => database })

  afterEach(() => {
    expect(database.connect).not.toHaveBeenCalled()
  })

  it('refuses a POST from another site’s page with 403, before any lookup or claim (audit L2)', async () => {
    const untouched = offline()
    const guarded = orders({ now: () => AFTER_MIDNIGHT, pool: () => untouched })
    const sent = await call(guarded, ORDER, { headers: { host: 'umbrista.example', origin: 'https://evil.example' } })
    expect(sent).toMatchObject({ status: 403, body: { error: MESSAGES.crossSite } })
    expect(untouched.query).not.toHaveBeenCalled()
    expect(untouched.connect).not.toHaveBeenCalled()
  })

  it('refuses a pickup at 03:10, after closing (Review Focus 1)', async () => {
    const sent = await call(handler, { ...ORDER, pickup: '03:10' })
    expect(sent).toMatchObject({ status: 422, body: { error: MESSAGES.invalid, fields: { pickup: BOOKING_MESSAGES.pickupClosed } } })
  })

  it('refuses a pickup too soon to be made', async () => {
    const sent = await call(handler, { ...ORDER, pickup: '00:25' })
    expect(sent).toMatchObject({ status: 422, body: { fields: { pickup: BOOKING_MESSAGES.pickupSoon } } })
  })

  it('refuses an item that is not on the menu, or an option the bar does not have', async () => {
    const unknown = await call(handler, { ...ORDER, lines: [{ kind: 'item', id: 'free-coffee', qty: 1 }] })
    expect(unknown).toMatchObject({ status: 422, body: { fields: { lines: 'That is not on the menu.' } } })
    const gold = await call(handler, { ...ORDER, lines: [{ kind: 'custom', brew: { ...BREW, beans: 'gold' }, qty: 1 }] })
    expect(gold).toMatchObject({ status: 422, body: { fields: { lines: 'Choose beans the bar has.' } } })
  })

  it('refuses an empty order, too many of one thing, and too many lines', async () => {
    expect(await call(handler, { ...ORDER, lines: [] })).toMatchObject({ status: 422, body: { fields: { lines: 'Your order is empty.' } } })
    const many = await call(handler, { ...ORDER, lines: [{ kind: 'item', id: 'fog-line', qty: 21 }] })
    expect(many).toMatchObject({ status: 422, body: { fields: { lines: 'At most 20 of one thing.' } } })
    const long = await call(handler, { ...ORDER, lines: Array.from({ length: 21 }, () => ({ kind: 'item', id: 'fog-line', qty: 1 })) })
    expect(long).toMatchObject({ status: 422, body: { fields: { lines: 'At most 20 lines in one order.' } } })
  })

  it('refuses a price, a total or a name sent for a line', async () => {
    const priced = await call(handler, { ...ORDER, lines: [{ kind: 'item', id: 'fog-line', qty: 1, unitPrice: 1 }] })
    expect(priced.status).toBe(422)
    expect((await call(handler, { ...ORDER, total: 1 })).status).toBe(422)
    const named = await call(handler, { ...ORDER, lines: [{ kind: 'item', id: 'fog-line', qty: 1, name: 'Free' }] })
    expect(named.status).toBe(422)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('POST /api/orders', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  const handler = () => orders({ now: () => AFTER_MIDNIGHT, pool: () => app })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 10)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.orders; delete from public.idempotency_keys; delete from public.rate_limits')
  })

  it('accepts 01:30 for the café night that began the evening before, priced by the server (Review Focus 1)', async () => {
    const sent = await call(handler(), ORDER)
    expect(sent.status).toBe(201)
    const body = sent.body as { code: string; pickupAt: string; total: number }
    expect(isCode(body.code)).toBe(true)
    expect(body.pickupAt).toBe('2026-12-02T01:30:00.000Z')
    expect(body.total).toBe(TOTAL)
    const { rows } = await db.owner.query(`select to_char(night, 'YYYY-MM-DD') as night, total from public.orders`)
    expect(rows).toEqual([{ night: '2026-12-01', total: TOTAL }])
    const { rows: lines } = await db.owner.query('select item_id, name, unit_price from public.order_lines order by line')
    expect(lines).toEqual([
      { item_id: 'fog-line', name: MENU.find((item) => item.id === 'fog-line')!.name, unit_price: 340 },
      { item_id: 'custom', name: 'Small hours', unit_price: 460 },
    ])
  })

  it('creates one order for the same Idempotency-Key sent twice, and returns the same code (Review Focus 4)', async () => {
    const key = crypto.randomUUID()
    const sent = await Promise.all([call(handler(), ORDER, { key }), call(handler(), ORDER, { key })])
    expect(sent[0]?.status).toBe(201)
    expect(sent[1]).toEqual(sent[0])
    const again = await call(handler(), ORDER, { key })
    expect(again).toEqual(sent[0])
    const { rows } = await db.owner.query('select count(*)::int as n from public.orders')
    expect(rows[0]?.n).toBe(1)
  })

  it('takes ten orders an hour from one visitor, and refuses the eleventh', async () => {
    for (let n = 0; n < 10; n++) expect((await call(handler(), ORDER)).status).toBe(201)
    const eleventh = await call(handler(), ORDER)
    expect(eleventh.status).toBe(429)
    expect(eleventh.headers['retry-after']).toMatch(/^\d+$/)
  })
})
