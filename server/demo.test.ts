import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isCode } from '../shared/codes.js'
import { addNights, cafeTime, openingWindow } from '../shared/hours.js'
import { OrderInput, ReservationInput, SubscriberInput } from '../shared/schemas.js'
import { DEMO_INPUTS, DEMO_MARKER, demoSeed, ensureDemo, seedDemo, type DemoSeed } from './demo.js'
import type { Queryable } from './ratelimit.js'
import { priceOrder } from './repo/orders.js'
import { createTestDatabase, sqlState, suiteName, testDatabaseUrl, testPool, type TestDatabase } from './test-db.js'

/** 21:05 café time on Tuesday 1 December 2026: tonight is the night of 1 December. */
const EVENING = new Date('2026-12-01T21:05:00Z')
/** 04:30 café time on 2 December, when the nightly job runs: the night ahead is 2 December. */
const NIGHTLY = new Date('2026-12-02T04:30:00Z')

const PERMISSION_DENIED = '42501'

describe('the demo seed', () => {
  it('is the same every time for the same night', () => {
    expect(demoSeed(EVENING)).toEqual(demoSeed(EVENING))
    expect(demoSeed(EVENING)).toEqual(demoSeed(new Date('2026-12-02T01:30:00Z')))
  })

  it('is for the café night current when it runs, with one or two for the next night', () => {
    const seed = demoSeed(NIGHTLY)
    expect(seed.night).toBe('2026-12-02')
    const nights = seed.reservations.map((reservation) => reservation.night)
    expect(nights.filter((night) => night === '2026-12-02').length).toBeGreaterThanOrEqual(6)
    expect(nights.filter((night) => night === '2026-12-03').length).toBeGreaterThanOrEqual(1)
    expect(nights.every((night) => night === '2026-12-02' || night === '2026-12-03')).toBe(true)
    expect(seed.orders.every((order) => order.night === '2026-12-02')).toBe(true)
    // 01:30 still belongs to the night before (Review Focus 1).
    expect(demoSeed(new Date('2026-12-02T01:30:00Z')).night).toBe('2026-12-01')
  })

  it('holds about 8 reservations, about 6 orders and about 5 sign-ups', () => {
    const seed = demoSeed(EVENING)
    expect(seed.reservations.filter((reservation) => reservation.night === seed.night).length).toBeGreaterThanOrEqual(7)
    expect(seed.orders.length).toBeGreaterThanOrEqual(5)
    expect(seed.subscribers.length).toBeGreaterThanOrEqual(4)
  })

  it('sends what the real forms would accept: names, phone numbers, times, menu items and brews', () => {
    for (const reservation of DEMO_INPUTS.reservations) {
      const input = { night: '2026-12-01', time: reservation.time, party: reservation.party, name: reservation.name, phone: reservation.phone }
      expect(ReservationInput.safeParse(input).success, reservation.code).toBe(true)
    }
    for (const order of DEMO_INPUTS.orders) {
      const input = { pickup: order.pickup, name: order.name, phone: order.phone, lines: order.lines }
      expect(OrderInput.safeParse(input).success, order.code).toBe(true)
    }
    for (const subscriber of demoSeed(EVENING).subscribers) {
      expect(SubscriberInput.safeParse({ email: subscriber.email }).success, subscriber.email).toBe(true)
    }
  })

  it('is obviously invented: reserved phone numbers and addresses on example.com only', () => {
    const seed = demoSeed(EVENING)
    for (const { phone } of [...seed.reservations, ...seed.orders]) expect(phone).toMatch(/^555-01\d\d$/)
    for (const { email } of seed.subscribers) expect(email).toMatch(/@example\.com$/)
  })

  it('has fixed codes, each a valid code and none repeated', () => {
    const seed = demoSeed(EVENING)
    const codes = [...seed.reservations, ...seed.orders].map((record) => record.code)
    for (const code of codes) expect(isCode(code), code).toBe(true)
    expect(new Set(codes).size).toBe(codes.length)
    expect(demoSeed(NIGHTLY).reservations.map((reservation) => reservation.code)).toEqual(seed.reservations.map((reservation) => reservation.code))
    expect(seed.reservations.find((reservation) => reservation.code === DEMO_MARKER)?.night).toBe(seed.night)
  })

  it('puts every time inside its night’s opening hours, all year round and across the clock changes', () => {
    const nights = ['2026-12-21', '2026-06-21', '2026-03-28', '2026-03-29', '2026-10-24', '2026-10-25', '2027-01-01']
    for (const night of nights) {
      const seed = demoSeed(cafeTime(night, '20:00'))
      expect(seed.night).toBe(night)
      for (const { night: own, arrivesAt } of seed.reservations) {
        const { opens, closes } = openingWindow(own)
        expect(arrivesAt.getTime(), `${own} ${arrivesAt.toISOString()}`).toBeGreaterThanOrEqual(opens.getTime())
        expect(arrivesAt.getTime()).toBeLessThan(closes.getTime())
      }
      for (const { pickupAt } of seed.orders) {
        const { opens, closes } = openingWindow(night)
        expect(pickupAt.getTime(), `${night} ${pickupAt.toISOString()}`).toBeGreaterThanOrEqual(opens.getTime())
        expect(pickupAt.getTime()).toBeLessThan(closes.getTime())
      }
    }
  })

  it('prices every order from the menu and the bar, as the real API does', () => {
    const seed = demoSeed(EVENING)
    for (const [index, order] of seed.orders.entries()) {
      const priced = priceOrder(DEMO_INPUTS.orders[index]!.lines)
      expect(order.lines).toEqual(priced.lines)
      expect(order.total).toBe(priced.total)
      expect(order.total).toBeGreaterThan(0)
    }
    expect(seed.orders.some((order) => order.lines.some((line) => line.itemId === 'custom'))).toBe(true)
  })

  it('dates the sign-ups on earlier nights, newest first', () => {
    const seed = demoSeed(EVENING)
    const times = seed.subscribers.map((subscriber) => subscriber.createdAt.getTime())
    expect(times).toEqual(times.toSorted((a, b) => b - a))
    expect(Math.max(...times)).toBeLessThan(cafeTime(seed.night, '00:00').getTime())
    expect(seed.subscribers[0]?.createdAt).toEqual(cafeTime(addNights(seed.night, -1), '22:00'))
  })
})

const url = testDatabaseUrl()

/** The demo tables' rows, as the seed describes them. */
async function demoRows(owner: pg.Client) {
  const reservations = await owner.query(
    `select code, to_char(night, 'YYYY-MM-DD') as night, arrives_at, party, name, phone, status, status_changed_at, status_changed_by
     from demo.reservations order by code`,
  )
  const orders = await owner.query(
    `select code, to_char(night, 'YYYY-MM-DD') as night, pickup_at, name, phone, total, status, status_changed_at, status_changed_by,
       (select json_agg(json_build_object('itemId', l.item_id, 'name', l.name, 'options', l.options, 'qty', l.qty, 'unitPrice', l.unit_price) order by l.line)
        from demo.order_lines l where l.order_id = o.id) as lines
     from demo.orders o order by code`,
  )
  const subscribers = await owner.query('select email, created_at from demo.subscribers order by email')
  return { reservations: reservations.rows, orders: orders.rows, subscribers: subscribers.rows }
}

const byCode = <T extends { code: string }>(rows: T[]) => rows.toSorted((a, b) => a.code.localeCompare(b.code))

/** What demoRows should read after seeding `seed`. */
function expected(seed: DemoSeed) {
  return {
    reservations: byCode(seed.reservations).map((r) => ({
      code: r.code,
      night: r.night,
      arrives_at: r.arrivesAt,
      party: r.party,
      name: r.name,
      phone: r.phone,
      status: 'booked',
      status_changed_at: null,
      status_changed_by: null,
    })),
    orders: byCode(seed.orders).map((o) => ({
      code: o.code,
      night: o.night,
      pickup_at: o.pickupAt,
      name: o.name,
      phone: o.phone,
      total: o.total,
      status: 'placed',
      status_changed_at: null,
      status_changed_by: null,
      lines: o.lines,
    })),
    subscribers: seed.subscribers.toSorted((a, b) => a.email.localeCompare(b.email)).map((s) => ({ email: s.email, created_at: s.createdAt })),
  }
}

describe.skipIf(!url)(suiteName('seeding the demo', url), () => {
  let db: TestDatabase
  let demo: pg.Pool

  beforeAll(async () => {
    db = await createTestDatabase()
    demo = testPool(db, 'umbrista_demo', 3)
  }, 60_000)

  afterAll(async () => {
    await demo?.end()
    await db?.drop()
  })

  const seedAs = async (now: Date) => {
    const client = await demo.connect()
    try {
      return await seedDemo(client, now)
    } finally {
      client.release()
    }
  }

  it('fills the demo tables with exactly the seed, as the demo role', async () => {
    const counts = await seedAs(EVENING)
    const seed = demoSeed(EVENING)
    expect(counts).toEqual({ reservations: seed.reservations.length, orders: seed.orders.length, subscribers: seed.subscribers.length })
    expect(await demoRows(db.owner)).toEqual(expected(seed))
  })

  it('puts back what a demo session changed, and is harmless to run twice', async () => {
    await seedAs(EVENING)
    await db.owner.query(`update demo.reservations set status = 'seated', status_changed_at = now() where code = $1`, [DEMO_MARKER])
    await db.owner.query(`update demo.orders set status = 'collected', status_changed_at = now()`)
    await seedAs(EVENING)
    await seedAs(EVENING)
    expect(await demoRows(db.owner)).toEqual(expected(demoSeed(EVENING)))
  })

  it('moves the seed to the night current when it runs', async () => {
    await seedAs(EVENING)
    await seedAs(NIGHTLY)
    expect(await demoRows(db.owner)).toEqual(expected(demoSeed(NIGHTLY)))
  })

  it('never touches the real tables', async () => {
    await db.owner.query('delete from public.reservations; delete from public.subscribers')
    await db.owner.query(
      `insert into public.reservations (code, night, arrives_at, party, name, phone)
       values ('UMB-REAX22', '2026-12-01', '2026-12-01T22:00:00Z', 2, 'Real guest', '912345678')`,
    )
    await db.owner.query(`insert into public.subscribers (email) values ('real@example.com')`)
    await seedAs(EVENING)
    expect((await db.owner.query('select code from public.reservations')).rows).toEqual([{ code: 'UMB-REAX22' }])
    expect((await db.owner.query('select email from public.subscribers')).rows).toEqual([{ email: 'real@example.com' }])
    // And the demo role could not have: it has no privilege on public at all.
    expect(await sqlState(demo.query('delete from public.reservations'))).toBe(PERMISSION_DENIED)
  })

  it('leaves the demo as it was when a seed fails part way', async () => {
    await seedAs(EVENING)
    const before = await demoRows(db.owner)
    const client = await demo.connect()
    try {
      // A connection whose third insert (the order lines) fails: the deletes and the inserts before
      // it must be rolled back with it.
      let inserts = 0
      const failing = {
        query: (sql: string, params?: unknown[]) => {
          if (sql.trimStart().startsWith('insert') && ++inserts === 3) return Promise.reject(new Error('lost'))
          return client.query(sql, params)
        },
      } as unknown as Queryable
      await expect(seedDemo(failing, NIGHTLY)).rejects.toThrow('lost')
    } finally {
      client.release()
    }
    expect(await demoRows(db.owner)).toEqual(before)
  })

  it('reseeds when the demo has drifted from tonight, and only then', async () => {
    await db.owner.query('delete from demo.order_lines; delete from demo.orders; delete from demo.reservations; delete from demo.subscribers')
    expect(await ensureDemo(demo, EVENING)).toBe(true)
    expect(await demoRows(db.owner)).toEqual(expected(demoSeed(EVENING)))

    await db.owner.query(`update demo.reservations set status = 'seated' where code = $1`, [DEMO_MARKER])
    expect(await ensureDemo(demo, new Date('2026-12-02T01:30:00Z'))).toBe(false)
    expect((await db.owner.query('select status from demo.reservations where code = $1', [DEMO_MARKER])).rows).toEqual([{ status: 'seated' }])

    // The next night, yesterday's seed has drifted.
    expect(await ensureDemo(demo, NIGHTLY)).toBe(true)
    expect(await demoRows(db.owner)).toEqual(expected(demoSeed(NIGHTLY)))
  })

  it('re-seeds a drifted demo once when several starts find it drifted at the same moment', async () => {
    await db.owner.query('delete from demo.order_lines; delete from demo.orders; delete from demo.reservations; delete from demo.subscribers')
    const reseeded = await Promise.all([ensureDemo(demo, EVENING), ensureDemo(demo, EVENING), ensureDemo(demo, EVENING)])
    expect(reseeded.filter(Boolean)).toHaveLength(1)
    expect(await demoRows(db.owner)).toEqual(expected(demoSeed(EVENING)))
  })

  it('writes nothing when asked to seed only a drifted demo that is current', async () => {
    await seedAs(EVENING)
    await db.owner.query(`update demo.reservations set status = 'seated' where code = $1`, [DEMO_MARKER])
    const client = await demo.connect()
    try {
      expect(await seedDemo(client, EVENING, { onlyIfDrifted: true })).toBeNull()
    } finally {
      client.release()
    }
    expect((await db.owner.query('select status from demo.reservations where code = $1', [DEMO_MARKER])).rows).toEqual([{ status: 'seated' }])
  })

  it('is safe when two seeds run at once', async () => {
    await Promise.all([seedAs(EVENING), seedAs(EVENING), ensureDemo(demo, NIGHTLY)])
    const rows = await demoRows(db.owner)
    const options = [expected(demoSeed(EVENING)), expected(demoSeed(NIGHTLY))]
    expect(options).toContainEqual(rows)
  })
})
