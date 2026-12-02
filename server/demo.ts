import type pg from 'pg'
import { addNights, cafeNight, cafeTime } from '../shared/hours.js'
import type { OrderInput } from '../shared/schemas.js'
import type { Queryable } from './ratelimit.js'
import { priceOrder, type PricedLine } from './repo/orders.js'

/*
 * The staff demo's dataset (plan Task 16): a fixed seed of invented records for the café night
 * current when it runs, written into the `demo` schema as the demo's own role.
 *
 * Everything here is made up and looks it: the names are invented, the phone numbers are in the
 * 555-01xx range set aside for fiction, the addresses are on example.com (reserved for examples),
 * and the codes are fixed and all begin `UMB-DEM`. Each reservation and order is written as the
 * real forms would send it (the tests check them against the same schemas) and the orders are
 * priced by the same code as the real API.
 *
 * The nightly job (api/cron/nightly.ts) re-seeds it after closing, and starting a demo re-seeds it
 * when it has drifted from tonight (the job did not run, or the night has turned), so a reviewer
 * always finds tonight's records. A demo session can only change statuses, so a re-seed puts back
 * whatever it changed.
 */

interface SeedReservation {
  code: string
  /** 0 for tonight, 1 for the next night. */
  nightsAhead: 0 | 1
  /** HH:MM, café time, as the reservation form sends it. */
  time: string
  party: number
  name: string
  phone: string
}

interface SeedOrder {
  code: string
  /** HH:MM, café time, tonight, as the order form sends it. */
  pickup: string
  name: string
  phone: string
  lines: OrderInput['lines']
}

/*
 * Every time is between 21:30 and 01:45 café time: after the latest sunset of the year (about
 * 21:05 in late June) and before the 03:00 close, so each one falls inside its night's opening
 * hours whatever the date.
 */
const RESERVATIONS: readonly SeedReservation[] = [
  { code: 'UMB-DEMRA2', nightsAhead: 0, time: '21:30', party: 2, name: 'Ada Morrow', phone: '555-0101' },
  { code: 'UMB-DEMRB3', nightsAhead: 0, time: '21:45', party: 4, name: 'Bento Quill', phone: '555-0102' },
  { code: 'UMB-DEMRC4', nightsAhead: 0, time: '22:00', party: 1, name: 'Cleo Vance', phone: '555-0103' },
  { code: 'UMB-DEMRD5', nightsAhead: 0, time: '22:30', party: 3, name: 'Duarte Fenn', phone: '555-0104' },
  { code: 'UMB-DEMRE6', nightsAhead: 0, time: '23:00', party: 6, name: 'Edda Marsh', phone: '555-0105' },
  { code: 'UMB-DEMRF7', nightsAhead: 0, time: '23:30', party: 2, name: 'Faro Lind', phone: '555-0106' },
  { code: 'UMB-DEMRG8', nightsAhead: 0, time: '00:15', party: 2, name: 'Gil Ashby', phone: '555-0107' },
  { code: 'UMB-DEMRH9', nightsAhead: 0, time: '01:00', party: 5, name: 'Hana Stroud', phone: '555-0108' },
  { code: 'UMB-DEMRJ2', nightsAhead: 1, time: '22:00', party: 2, name: 'Ivo Penhall', phone: '555-0109' },
  { code: 'UMB-DEMRK3', nightsAhead: 1, time: '23:15', party: 8, name: 'Juno Brack', phone: '555-0110' },
]

const ORDERS: readonly SeedOrder[] = [
  { code: 'UMB-DEMPA2', pickup: '21:45', name: 'Kit Arden', phone: '555-0111', lines: [{ kind: 'item', id: 'fog-line', qty: 2 }] },
  {
    code: 'UMB-DEMPB3',
    pickup: '22:15',
    name: 'Lio Sable',
    phone: '555-0112',
    lines: [
      { kind: 'item', id: 'lantern', qty: 1 },
      { kind: 'item', id: 'burnt-custard-tart', qty: 1 },
    ],
  },
  {
    code: 'UMB-DEMPC4',
    pickup: '22:45',
    name: 'Mina Corr',
    phone: '555-0113',
    lines: [{ kind: 'custom', brew: { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'oat', name: 'Small hours' }, qty: 1 }],
  },
  {
    code: 'UMB-DEMPD5',
    pickup: '23:15',
    name: 'Nuno Wray',
    phone: '555-0114',
    lines: [
      { kind: 'item', id: 'night-ferry', qty: 1 },
      { kind: 'item', id: 'olive-oil-orange-cake', qty: 2 },
    ],
  },
  { code: 'UMB-DEMPE6', pickup: '00:30', name: 'Odile Fane', phone: '555-0115', lines: [{ kind: 'item', id: 'last-tram', qty: 3 }] },
  {
    code: 'UMB-DEMPF7',
    pickup: '01:45',
    name: 'Pim Hollis',
    phone: '555-0116',
    lines: [
      { kind: 'item', id: 'three-oclock', qty: 1 },
      { kind: 'custom', brew: { beans: 'decaf', roast: 'dark', method: 'espresso', milk: 'spot' }, qty: 1 },
      { kind: 'item', id: 'dark-chocolate-sea-salt', qty: 1 },
    ],
  },
]

/** The list's sign-ups, each joined at 22:00 café time this many nights before tonight. */
const SUBSCRIBERS: readonly { email: string; nightsAgo: number }[] = [
  { email: 'night.owl@example.com', nightsAgo: 1 },
  { email: 'last.tram@example.com', nightsAgo: 3 },
  { email: 'fog.reader@example.com', nightsAgo: 6 },
  { email: 'lamp.lighter@example.com', nightsAgo: 10 },
  { email: 'harbour.walk@example.com', nightsAgo: 15 },
]

/** The seed's records as the forms would send them (for the tests). */
export const DEMO_INPUTS = { reservations: RESERVATIONS, orders: ORDERS } as const

/** Tonight's first reservation: if it is not there for tonight, the demo has drifted. */
export const DEMO_MARKER = 'UMB-DEMRA2'

/** The seed for one night, ready to store. */
export interface DemoSeed {
  /** The café night it is for, YYYY-MM-DD. */
  night: string
  reservations: { code: string; night: string; arrivesAt: Date; party: number; name: string; phone: string }[]
  orders: { code: string; night: string; pickupAt: Date; name: string; phone: string; total: number; lines: PricedLine[] }[]
  subscribers: { email: string; createdAt: Date }[]
}

/** The seed for the café night current at `now`. The same night always gives the same seed. */
export function demoSeed(now: Date): DemoSeed {
  const night = cafeNight(now)
  return {
    night,
    reservations: RESERVATIONS.map(({ code, nightsAhead, time, party, name, phone }) => {
      const own = addNights(night, nightsAhead)
      return { code, night: own, arrivesAt: cafeTime(own, time), party, name, phone }
    }),
    orders: ORDERS.map(({ code, pickup, name, phone, lines }) => {
      const priced = priceOrder(lines)
      return { code, night, pickupAt: cafeTime(night, pickup), name, phone, total: priced.total, lines: priced.lines }
    }),
    subscribers: SUBSCRIBERS.map(({ email, nightsAgo }) => ({ email, createdAt: cafeTime(addNights(night, -nightsAgo), '22:00') })),
  }
}

/** How many records a seed wrote. */
export interface SeedCounts {
  reservations: number
  orders: number
  subscribers: number
}

/** Whether tonight's first seed reservation is there for café night `night`. */
async function isCurrent(client: Queryable, night: string): Promise<boolean> {
  const { rows } = await client.query('select 1 from demo.reservations where code = $1 and night = $2::date', [DEMO_MARKER, night])
  return rows.length > 0
}

/** Any fixed number: the advisory lock that keeps two seeds from running at once. */
const SEED_LOCK = 1_312_016

/**
 * Empties the demo tables and fills them with the seed for the café night current at `now`, in
 * one transaction: a seed that fails part way leaves the demo as it was. Returns how many of each
 * it wrote.
 *
 * `client` must be one connection (a pg.Client, or a client taken from a pool), never a pool: the
 * transaction must run on a single connection. It runs as the demo role, which may delete and
 * insert in `demo` and has no privilege on the real tables.
 */
export function seedDemo(client: Queryable, now?: Date): Promise<SeedCounts>
/** With `onlyIfDrifted`, writes nothing and answers null if, once the lock is held, the demo is current for tonight. */
export function seedDemo(client: Queryable, now: Date, options: { onlyIfDrifted: true }): Promise<SeedCounts | null>
export async function seedDemo(client: Queryable, now: Date = new Date(), options: { onlyIfDrifted?: boolean } = {}): Promise<SeedCounts | null> {
  const seed = demoSeed(now)
  await client.query('begin')
  try {
    // A second seed waits here until the first has committed, then replaces what it wrote.
    await client.query('select pg_advisory_xact_lock($1)', [SEED_LOCK])
    // Checked again under the lock: of several visitors who found the demo drifted at the same
    // moment, the first re-seeds and the others find it current and leave it be.
    if (options.onlyIfDrifted && (await isCurrent(client, seed.night))) {
      await client.query('commit')
      return null
    }
    await client.query('delete from demo.order_lines')
    await client.query('delete from demo.orders')
    await client.query('delete from demo.reservations')
    await client.query('delete from demo.subscribers')

    const r = seed.reservations
    await client.query(
      `insert into demo.reservations (code, night, arrives_at, party, name, phone)
       select * from unnest($1::text[], $2::date[], $3::timestamptz[], $4::smallint[], $5::text[], $6::text[])`,
      [r.map((x) => x.code), r.map((x) => x.night), r.map((x) => x.arrivesAt.toISOString()), r.map((x) => x.party), r.map((x) => x.name), r.map((x) => x.phone)],
    )

    const o = seed.orders
    const { rows } = await client.query<{ id: string; code: string }>(
      `insert into demo.orders (code, night, pickup_at, name, phone, total)
       select * from unnest($1::text[], $2::date[], $3::timestamptz[], $4::text[], $5::text[], $6::int[])
       returning id, code`,
      [o.map((x) => x.code), o.map((x) => x.night), o.map((x) => x.pickupAt.toISOString()), o.map((x) => x.name), o.map((x) => x.phone), o.map((x) => x.total)],
    )
    const ids = new Map(rows.map((row) => [row.code, row.id]))
    const lines = o.flatMap((order) => order.lines.map((line, index) => ({ orderId: ids.get(order.code), line: index + 1, ...line })))
    await client.query(
      `insert into demo.order_lines (order_id, line, item_id, name, options, qty, unit_price)
       select order_id, line, item_id, name, options::jsonb, qty, unit_price
       from unnest($1::uuid[], $2::smallint[], $3::text[], $4::text[], $5::text[], $6::smallint[], $7::int[])
         as l(order_id, line, item_id, name, options, qty, unit_price)`,
      [
        lines.map((x) => x.orderId),
        lines.map((x) => x.line),
        lines.map((x) => x.itemId),
        lines.map((x) => x.name),
        lines.map((x) => (x.options === null ? null : JSON.stringify(x.options))),
        lines.map((x) => x.qty),
        lines.map((x) => x.unitPrice),
      ],
    )

    const s = seed.subscribers
    await client.query(
      `insert into demo.subscribers (email, created_at)
       select * from unnest($1::text[], $2::timestamptz[])`,
      [s.map((x) => x.email), s.map((x) => x.createdAt.toISOString())],
    )
    await client.query('commit')
    return { reservations: r.length, orders: o.length, subscribers: s.length }
  } catch (error) {
    await client.query('rollback')
    throw error
  }
}

/** What ensureDemo needs: the demo role's pool, to take one connection from. */
export type DemoPool = Pick<pg.Pool, 'connect'>

/**
 * Re-seeds the demo if it has drifted from the café night current at `now` (tonight's first seed
 * reservation is not there for tonight: the nightly job has not run since the night turned, or the
 * demo was never seeded). Returns whether it re-seeded. A demo that is current is left as it is, so
 * a reviewer's changes stay until the next night; and when several starts find it drifted at once,
 * only the first re-seeds (the check is made again under the seed's lock).
 */
export async function ensureDemo(db: DemoPool, now: Date = new Date()): Promise<boolean> {
  const client = await db.connect()
  try {
    // Most starts find the demo current and take no lock at all.
    if (await isCurrent(client, cafeNight(now))) return false
    return (await seedDemo(client, now, { onlyIfDrifted: true })) !== null
  } finally {
    client.release()
  }
}
