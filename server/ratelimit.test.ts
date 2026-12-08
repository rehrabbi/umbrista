import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { RateLimitUnavailable, accountKey, hit, visitorKey } from './ratelimit.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from './test-db.js'

/** A secret for these tests only; production's lives in Vercel's environment. */
const TEST_SECRET = 'test-only-'.padEnd(48, 'x')

const from = (address: string, socket?: string) => ({
  headers: { 'x-real-ip': address },
  socket: { remoteAddress: socket },
})

beforeEach(() => {
  vi.stubEnv('RATE_LIMIT_SECRET', TEST_SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('visitorKey', () => {
  it('is a keyed hash, never the address', () => {
    const key = visitorKey(from('203.0.113.7'))
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(key).not.toContain('203.0.113.7')
    expect(key).not.toContain('cb007107') // the address in hex
  })

  it('is the same for the same address and different for another', () => {
    expect(visitorKey(from('203.0.113.7'))).toBe(visitorKey(from('203.0.113.7')))
    expect(visitorKey(from('203.0.113.7'))).not.toBe(visitorKey(from('203.0.113.8')))
  })

  it('groups IPv6 addresses by their /64, however they are written', () => {
    const one = visitorKey(from('2001:db8:1:2::1'))
    expect(visitorKey(from('2001:db8:1:2:ffff:ffff:ffff:fffe'))).toBe(one)
    expect(visitorKey(from('2001:0DB8:0001:0002:0000:0000:0000:0042'))).toBe(one)
    expect(visitorKey(from('2001:db8:1:2::1%eth0'))).toBe(one)
    expect(visitorKey(from('2001:db8:1:3::1'))).not.toBe(one)
    expect(visitorKey(from('2001:db8::1'))).toBe(visitorKey(from('2001:db8:0:0:1::1')))
  })

  it('treats an IPv4-mapped IPv6 address as the IPv4 address', () => {
    const ipv4 = visitorKey(from('203.0.113.7'))
    for (const spelling of ['::ffff:203.0.113.7', '::FFFF:203.0.113.7', '::ffff:cb00:7107', '0:0:0:0:0:ffff:203.0.113.7', '0::ffff:cb00:7107']) {
      expect(visitorKey(from(spelling)), spelling).toBe(ipv4)
    }
    expect(visitorKey(from('::fffe:cb00:7107'))).not.toBe(ipv4)
  })

  it("reads Vercel's x-real-ip, and the socket only when there is none", () => {
    expect(visitorKey({ headers: {}, socket: { remoteAddress: '203.0.113.7' } })).toBe(visitorKey(from('203.0.113.7')))
    expect(visitorKey(from('198.51.100.1', '203.0.113.7'))).toBe(visitorKey(from('198.51.100.1')))
    expect(visitorKey({ headers: { 'x-real-ip': ' 198.51.100.1 ' } })).toBe(visitorKey(from('198.51.100.1')))
  })

  it('puts every visitor with no readable address in one shared key', () => {
    const unknown = visitorKey({ headers: {} })
    expect(unknown).toMatch(/^[0-9a-f]{64}$/)
    expect(visitorKey(from('not an address'))).toBe(unknown)
  })

  it('depends on the secret', () => {
    const key = visitorKey(from('203.0.113.7'))
    vi.stubEnv('RATE_LIMIT_SECRET', 'another-test-only-'.padEnd(48, 'y'))
    expect(visitorKey(from('203.0.113.7'))).not.toBe(key)
  })

  it('fails closed without a secret, or with a short one, and never names the address', () => {
    for (const secret of ['', 'short']) {
      vi.stubEnv('RATE_LIMIT_SECRET', secret)
      let thrown: unknown
      try {
        visitorKey(from('203.0.113.7'))
      } catch (error) {
        thrown = error
      }
      expect(thrown).toBeInstanceOf(RateLimitUnavailable)
      expect(String((thrown as Error).message)).not.toContain('203.0.113.7')
    }
  })
})

describe('accountKey', () => {
  it('is a keyed hash in the form hit takes, never the email address', async () => {
    const key = accountKey('mara@example.com')
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(key).not.toContain('mara')
    expect(key).not.toContain(Buffer.from('mara@example.com').toString('hex'))
    const db = { query: vi.fn().mockResolvedValue({ rows: [{ count: 1, retry_after: 0 }] }) }
    await expect(hit(key, 'staff-login-account', 20, 3600, db)).resolves.toEqual({ ok: true, retryAfter: 0 })
  })

  it('is one key for every spelling of one address, and another for another address', () => {
    const key = accountKey('mara@example.com')
    expect(accountKey(' Mara@EXAMPLE.com ')).toBe(key)
    expect(accountKey('mara@example.org')).not.toBe(key)
  })

  it('never equals a visitor key, even for a string that is also an address', () => {
    for (const address of ['203.0.113.7', 'unknown', '2001:db8:1:2::/64']) {
      expect(accountKey(address)).not.toBe(visitorKey(from(address)))
    }
    expect(accountKey('unknown')).not.toBe(visitorKey({ headers: {} }))
  })

  it('depends on the secret, and fails closed without one', () => {
    const key = accountKey('mara@example.com')
    vi.stubEnv('RATE_LIMIT_SECRET', 'another-test-only-'.padEnd(48, 'y'))
    expect(accountKey('mara@example.com')).not.toBe(key)
    vi.stubEnv('RATE_LIMIT_SECRET', 'short')
    expect(() => accountKey('mara@example.com')).toThrow(RateLimitUnavailable)
  })
})

describe('hit, before it reaches the database', () => {
  const db = { query: vi.fn() }

  it('refuses a key that is not a hash, so a raw address can never be stored', async () => {
    await expect(hit('203.0.113.7', 'reservations', 5, 3600, db)).rejects.toThrow(TypeError)
    expect(db.query).not.toHaveBeenCalled()
  })

  it('refuses a bad bucket, limit or window', async () => {
    const key = 'a'.repeat(64)
    await expect(hit(key, 'Reservations!', 5, 3600, db)).rejects.toThrow(RangeError)
    await expect(hit(key, 'reservations', 0, 3600, db)).rejects.toThrow(RangeError)
    await expect(hit(key, 'reservations', 5, 0, db)).rejects.toThrow(RangeError)
    // A window longer than the 24 hours rows are kept would be cut short by the sweep.
    await expect(hit(key, 'reservations', 5, 86_401, db)).rejects.toThrow(RangeError)
    expect(db.query).not.toHaveBeenCalled()
  })
})

describe("hit's sweep of old rows", () => {
  it('never turns an allowed call into an error when it fails', async () => {
    const db = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ count: 1, retry_after: 3600 }] })
        .mockRejectedValueOnce(new Error('canceling statement due to lock timeout')),
    }
    await expect(hit('a'.repeat(64), 'reservations', 5, 3600, db)).resolves.toEqual({ ok: true, retryAfter: 0 })
    expect(db.query).toHaveBeenCalledTimes(2)
  })

  it('checks the age of each row it deletes, not only of the rows it picked', async () => {
    const db = { query: vi.fn().mockResolvedValue({ rows: [{ count: 1, retry_after: 3600 }] }) }
    await hit('a'.repeat(64), 'reservations', 5, 3600, db)
    const sweep = String(db.query.mock.calls[1]?.[0])
    expect(sweep.match(/window_start < now\(\) - interval '24 hours'/g)).toHaveLength(2)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('hit', url), () => {
  let db: TestDatabase
  let app: pg.Pool

  beforeAll(async () => {
    db = await createTestDatabase()
    // As the app's own role, with room for twenty callers at once.
    app = testPool(db, 'umbrista_app', 20)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.rate_limits')
  })

  it('allows exactly the limit in a window under twenty concurrent callers, and says when to retry', async () => {
    const key = visitorKey(from('203.0.113.7'))
    const results = await Promise.all(Array.from({ length: 20 }, () => hit(key, 'reservations', 5, 3600, app)))
    const allowed = results.filter((result) => result.ok)
    const refused = results.filter((result) => !result.ok)
    expect(allowed).toHaveLength(5)
    expect(refused).toHaveLength(15)
    for (const result of allowed) expect(result.retryAfter).toBe(0)
    for (const result of refused) {
      expect(result.retryAfter).toBeGreaterThan(3500)
      expect(result.retryAfter).toBeLessThanOrEqual(3600)
    }
  })

  it('stores the keyed hash, never the address', async () => {
    await hit(visitorKey(from('203.0.113.7')), 'orders', 10, 3600, app)
    await hit(visitorKey(from('2001:db8:1:2::1')), 'orders', 10, 3600, app)
    const { rows } = await db.owner.query<{ key: string }>('select key from public.rate_limits')
    expect(rows).toHaveLength(2)
    for (const { key } of rows) {
      expect(key).toMatch(/^[0-9a-f]{64}$/)
      expect(key).not.toMatch(/203\.0\.113\.7|2001:db8/)
    }
  })

  it('counts each bucket on its own', async () => {
    const key = visitorKey(from('203.0.113.7'))
    expect((await hit(key, 'reservations', 1, 3600, app)).ok).toBe(true)
    expect((await hit(key, 'reservations', 1, 3600, app)).ok).toBe(false)
    expect((await hit(key, 'orders', 1, 3600, app)).ok).toBe(true)
  })

  it('starts a new window once the old one has ended', async () => {
    const key = visitorKey(from('203.0.113.7'))
    await hit(key, 'subscribers', 1, 60, app)
    expect((await hit(key, 'subscribers', 1, 60, app)).ok).toBe(false)
    await db.owner.query(`update public.rate_limits set window_start = window_start - interval '61 seconds'`)
    expect(await hit(key, 'subscribers', 1, 60, app)).toEqual({ ok: true, retryAfter: 0 })
  })

  it('deletes rows older than 24 hours, and keeps younger ones', async () => {
    const old = 'a'.repeat(64)
    const young = 'b'.repeat(64)
    await db.owner.query(
      `insert into public.rate_limits (key, bucket, window_start, count) values
         ($1, 'reservations', now() - interval '25 hours', 3),
         ($2, 'reservations', now() - interval '23 hours', 3)`,
      [old, young],
    )
    await hit(visitorKey(from('203.0.113.7')), 'reservations', 5, 3600, app)
    const { rows } = await db.owner.query<{ key: string }>('select key from public.rate_limits order by key')
    expect(rows.map((row) => row.key)).not.toContain(old)
    expect(rows.map((row) => row.key)).toContain(young)
  })
})
