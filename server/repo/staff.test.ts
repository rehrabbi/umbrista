import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIST_LIMIT } from '../../shared/staff.js'
import type { Queryable } from '../ratelimit.js'
import { createTestDatabase, sqlState, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../test-db.js'
import { findStaff, insertStaff, listOrders, listReservations, listSubscribers, staffName } from './staff.js'

const UNIQUE_VIOLATION = '23505'
const PERMISSION_DENIED = '42501'

/** A stand-in database whose every list query returns `count` rows. */
function rowsOf(count: number) {
  const at = new Date('2026-12-01T21:30:00Z')
  const row = (n: number) => ({ id: `id-${n}`, code: `UMB-${n}`, night: '2026-12-01', arrives_at: at, pickup_at: at, created_at: at, email: `g${n}@example.com` })
  const query = vi.fn(async (_sql: string) => ({ rows: Array.from({ length: count }, (_, n) => row(n)) }))
  return { query, db: { query } as unknown as Queryable }
}

describe('the staff lists, when there are more rows than they send (audit L8)', () => {
  it('asks for one row more than the limit, sends the limit, and says the list was cut', async () => {
    expect(LIST_LIMIT).toBe(200)
    for (const read of [
      (db: Queryable) => listReservations(db, 'public', '2026-12-01'),
      (db: Queryable) => listOrders(db, 'demo', '2026-12-01'),
      (db: Queryable) => listSubscribers(db, 'public'),
    ]) {
      const fake = rowsOf(LIST_LIMIT + 1)
      const listed = await read(fake.db)
      expect(listed.truncated).toBe(true)
      expect(listed.rows).toHaveLength(LIST_LIMIT)
      expect(fake.query.mock.calls[0]?.[0]).toMatch(/limit 201\s*$/)
    }
  })

  it('says nothing was cut when there are exactly the limit, or fewer', async () => {
    for (const count of [0, 1, LIST_LIMIT]) {
      const listed = await listSubscribers(rowsOf(count).db, 'public')
      expect(listed).toMatchObject({ truncated: false })
      expect(listed.rows).toHaveLength(count)
    }
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('the staff lists, on a database', url), () => {
  let db: TestDatabase
  let app: pg.Pool

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 2)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.reservations')
  })

  const book = (count: number) =>
    db.owner.query(
      `insert into public.reservations (code, night, arrives_at, party, name, phone)
       select 'UMB-' || translate(lpad(n::text, 6, '0'), '0123456789', 'ABCDEFGHJK'), '2026-12-01', '2026-12-01T21:00:00Z'::timestamptz + make_interval(secs => n), 2, 'Guest', '912345678'
       from generate_series(1, $1::int) as n`,
      [count],
    )

  it('sends the first 200 of 201 reservations, earliest first, and says the list was cut', async () => {
    await book(LIST_LIMIT + 1)
    const listed = await listReservations(app, 'public', '2026-12-01')
    expect(listed.truncated).toBe(true)
    expect(listed.rows).toHaveLength(LIST_LIMIT)
    expect(listed.rows[0]?.arrivesAt).toBe('2026-12-01T21:00:01.000Z')
  })

  it('says nothing was cut for exactly 200', async () => {
    await book(LIST_LIMIT)
    const listed = await listReservations(app, 'public', '2026-12-01')
    expect(listed).toMatchObject({ truncated: false })
    expect(listed.rows).toHaveLength(LIST_LIMIT)
  })
})

describe.skipIf(!url)(suiteName('staff accounts', url), () => {
  let db: TestDatabase
  let app: pg.Pool

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 2)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  it('are added by the owner, and found by email whatever its case', async () => {
    const id = await insertStaff(db.owner, { email: 'Mara@Example.com', name: 'Mara Quint', passwordHash: 'hash' })
    expect(await findStaff(app, 'mara@example.COM')).toEqual({ id, passwordHash: 'hash' })
    expect(await staffName(app, id)).toBe('Mara Quint')
    expect(await findStaff(app, 'nobody@example.com')).toBeNull()
  })

  it('take one account per email, whatever its case', async () => {
    expect(await sqlState(insertStaff(db.owner, { email: 'MARA@example.com', name: 'Another', passwordHash: 'hash' }))).toBe(
      UNIQUE_VIOLATION,
    )
  })

  it('cannot be added, changed or removed by the app’s role', async () => {
    expect(await sqlState(insertStaff(app, { email: 'teo@example.com', name: 'Teo', passwordHash: 'hash' }))).toBe(PERMISSION_DENIED)
    expect(await sqlState(app.query(`update public.staff set password_hash = 'x'`))).toBe(PERMISSION_DENIED)
    expect(await sqlState(app.query('delete from public.staff'))).toBe(PERMISSION_DENIED)
  })
})
