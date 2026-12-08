import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOKING_MESSAGES } from '../shared/booking.js'
import { isCode } from '../shared/codes.js'
import { MESSAGES } from '../server/http.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../server/test-db.js'
import { call } from '../server/test-http.js'
import { reservations } from './reservations.js'

const TEST_SECRET = 'test-only-'.padEnd(48, 'x')
/** 21:05 café time on 1 December 2026. */
const EVENING = new Date('2026-12-01T21:05:00Z')
const BOOKING = { night: '2026-12-03', time: '21:00', party: 2, name: 'Ines Duarte', phone: '+351 912 345 678' }

/** A database that is never reached by a refused request: lookups find nothing, and nothing can be written. */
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

describe('POST /api/reservations, refused before anything is stored', () => {
  const database = offline()
  const handler = reservations({ now: () => EVENING, pool: () => database })

  afterEach(() => {
    expect(database.connect).not.toHaveBeenCalled()
  })

  it('takes POST only', async () => {
    const sent = await call(handler, BOOKING, { method: 'GET' })
    expect(sent.status).toBe(405)
    expect(sent.headers.allow).toBe('POST')
  })

  it('refuses a POST from another site’s page with 403, before any lookup or claim (audit L2)', async () => {
    const untouched = offline()
    const guarded = reservations({ now: () => EVENING, pool: () => untouched })
    const headers = { host: 'umbrista.example', origin: 'https://evil.example' }
    const sent = await call(guarded, BOOKING, { headers })
    expect(sent).toMatchObject({ status: 403, body: { error: MESSAGES.crossSite } })
    expect(untouched.query).not.toHaveBeenCalled()
    expect(untouched.connect).not.toHaveBeenCalled()
    expect((await call(guarded, BOOKING, { headers: { host: 'umbrista.example', origin: 'null' } })).status).toBe(403)
  })

  it('lets a same-origin POST, or one with no Origin, through to the checks', async () => {
    const tooMany = { ...BOOKING, party: 9 }
    expect((await call(handler, tooMany, { headers: { host: 'umbrista.example', origin: 'https://umbrista.example' } })).status).toBe(422)
    expect((await call(handler, tooMany)).status).toBe(422)
  })

  it('needs an Idempotency-Key that is a UUID', async () => {
    expect((await call(handler, BOOKING, { key: null })).status).toBe(400)
    expect((await call(handler, BOOKING, { key: 'not-a-uuid' })).status).toBe(400)
  })

  it('needs a JSON body', async () => {
    expect((await call(handler, 'night=2026-12-03')).status).toBe(400)
    expect((await call(handler, BOOKING, { headers: { 'content-type': 'text/plain' } })).status).toBe(400)
  })

  it('refuses a party of more than 8 with a field message', async () => {
    const sent = await call(handler, { ...BOOKING, party: 9 })
    expect(sent).toMatchObject({ status: 422, body: { error: MESSAGES.invalid, fields: { party: 'Tables seat up to 8.' } } })
  })

  it('refuses a night that has passed with a field message', async () => {
    const sent = await call(handler, { ...BOOKING, night: '2026-11-30' })
    expect(sent).toMatchObject({ status: 422, body: { fields: { night: BOOKING_MESSAGES.nightPast } } })
  })

  it('refuses a time outside the café’s hours with a field message', async () => {
    for (const time of ['03:10', '12:00']) {
      const sent = await call(handler, { ...BOOKING, time })
      expect(sent, time).toMatchObject({ status: 422, body: { fields: { time: BOOKING_MESSAGES.timeClosed } } })
    }
  })

  it('refuses a night beyond 30 nights ahead, and says so', async () => {
    const sent = await call(handler, { ...BOOKING, night: '2027-01-05' })
    expect(sent).toMatchObject({ status: 422, body: { fields: { night: BOOKING_MESSAGES.nightFar } } })
  })

  it('refuses a price or any other field it does not know, without naming it', async () => {
    const sent = await call(handler, { ...BOOKING, total: 0 })
    expect(sent.status).toBe(422)
    expect(JSON.stringify(sent.body)).not.toContain('total')
  })
})

describe('POST /api/reservations, when the server cannot count requests', () => {
  it('answers a generic 500 without a rate-limit secret, and says nothing more', async () => {
    vi.stubEnv('RATE_LIMIT_SECRET', '')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const sent = await call(reservations({ now: () => EVENING, pool: offline }), BOOKING)
    expect(sent).toEqual({ status: 500, headers: expect.any(Object), body: { error: MESSAGES.server } })
    expect(log.mock.calls.join(' ')).not.toMatch(/Ines|912|203\.0\.113\.7/)
    log.mockRestore()
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('POST /api/reservations', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  const handler = () => reservations({ now: () => EVENING, pool: () => app })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 10)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.reservations; delete from public.idempotency_keys; delete from public.rate_limits')
  })

  const count = async () => Number((await db.owner.query<{ n: string }>('select count(*) as n from public.reservations')).rows[0]?.n)

  it('books the table and answers 201 with the code', async () => {
    const sent = await call(handler(), BOOKING)
    expect(sent.status).toBe(201)
    const { code } = sent.body as { code: string }
    expect(isCode(code)).toBe(true)
    const { rows } = await db.owner.query('select code, arrives_at, party from public.reservations')
    expect(rows).toEqual([{ code, arrives_at: new Date('2026-12-03T21:00:00Z'), party: 2 }])
  })

  it('accepts 01:30 as part of the night it follows', async () => {
    const sent = await call(handler(), { ...BOOKING, time: '01:30' })
    expect(sent.status).toBe(201)
    const { rows } = await db.owner.query('select arrives_at from public.reservations')
    expect(rows[0]?.arrives_at).toEqual(new Date('2026-12-04T01:30:00Z'))
  })

  it('creates one reservation for the same Idempotency-Key sent twice, and returns the same code (Review Focus 4)', async () => {
    const key = crypto.randomUUID()
    const first = await call(handler(), BOOKING, { key })
    const second = await call(handler(), BOOKING, { key })
    expect(first.status).toBe(201)
    expect(second).toEqual(first)
    expect(await count()).toBe(1)
  })

  it('creates one reservation when the same key arrives five times at once', async () => {
    const key = crypto.randomUUID()
    const sent = await Promise.all(Array.from({ length: 5 }, () => call(handler(), BOOKING, { key })))
    const codes = new Set(sent.map((reply) => (reply.body as { code: string }).code))
    expect(sent.every((reply) => reply.status === 201)).toBe(true)
    expect(codes.size).toBe(1)
    expect(await count()).toBe(1)
  })

  it('refuses the same key with other details, and never gives out the first code', async () => {
    const key = crypto.randomUUID()
    const first = await call(handler(), BOOKING, { key })
    const other = await call(handler(), { ...BOOKING, name: 'Teo Vale', phone: '912 000 111' }, { key })
    expect(other).toMatchObject({ status: 422, body: { error: MESSAGES.keyReused } })
    expect(JSON.stringify(other.body)).not.toContain((first.body as { code: string }).code)
    expect(await count()).toBe(1)
  })

  it('refuses the sixth reservation in an hour from one visitor with 429 and Retry-After', async () => {
    for (let n = 0; n < 5; n++) {
      expect((await call(handler(), { ...BOOKING, party: n + 1 })).status).toBe(201)
    }
    const sixth = await call(handler(), BOOKING)
    expect(sixth).toMatchObject({ status: 429, body: { error: MESSAGES.tooMany } })
    expect(Number(sixth.headers['retry-after'])).toBeGreaterThan(3500)
    expect(await count()).toBe(5)
    // Another visitor is counted on their own.
    expect((await call(handler(), BOOKING, { ip: '198.51.100.20' })).status).toBe(201)
  })

  it('stores no address: only keyed hashes in the rate limits', async () => {
    await call(handler(), BOOKING)
    const { rows } = await db.owner.query<{ key: string }>('select key from public.rate_limits')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.key).toMatch(/^[0-9a-f]{64}$/)
  })
})
