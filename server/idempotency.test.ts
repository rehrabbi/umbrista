import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fingerprint, idempotencyKey, once, storedReply } from './idempotency'
import { RateLimitUnavailable } from './ratelimit'
import { createTestDatabase, suiteName, testDatabaseUrl, type TestDatabase } from './test-db'

/** A secret for these tests only. */
const TEST_SECRET = 'test-only-'.padEnd(48, 'x')
const KEY = '3f1c2a9e-8b7d-4c6e-9f0a-1b2c3d4e5f60'

beforeEach(() => {
  vi.stubEnv('RATE_LIMIT_SECRET', TEST_SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('idempotencyKey', () => {
  it('takes a UUID, in either case, as lowercase', () => {
    expect(idempotencyKey({ 'idempotency-key': KEY })).toBe(KEY)
    expect(idempotencyKey({ 'idempotency-key': KEY.toUpperCase() })).toBe(KEY)
  })

  it('refuses a missing, repeated or malformed key', () => {
    expect(idempotencyKey({})).toBeNull()
    expect(idempotencyKey({ 'idempotency-key': '' })).toBeNull()
    expect(idempotencyKey({ 'idempotency-key': 'abc' })).toBeNull()
    expect(idempotencyKey({ 'idempotency-key': `${KEY} ` })).toBeNull()
    expect(idempotencyKey({ 'idempotency-key': `${KEY}x` })).toBeNull()
    expect(idempotencyKey({ 'idempotency-key': "'; drop table orders; --" })).toBeNull()
    expect(idempotencyKey({ 'idempotency-key': [KEY, KEY] as unknown as string })).toBeNull()
  })
})

describe('fingerprint', () => {
  it('is a keyed hash of the request, never the request', () => {
    const print = fingerprint('reservations', { name: 'Ines Duarte', phone: '912 345 678' })
    expect(print).toMatch(/^[0-9a-f]{64}$/)
    expect(print).not.toContain('912')
  })

  it('differs by request, by endpoint and by secret', () => {
    const one = fingerprint('reservations', { party: 2 })
    expect(fingerprint('reservations', { party: 2 })).toBe(one)
    expect(fingerprint('reservations', { party: 3 })).not.toBe(one)
    expect(fingerprint('orders', { party: 2 })).not.toBe(one)
    vi.stubEnv('RATE_LIMIT_SECRET', 'another-test-only-'.padEnd(48, 'y'))
    expect(fingerprint('reservations', { party: 2 })).not.toBe(one)
  })

  it('fails closed without the secret', () => {
    vi.stubEnv('RATE_LIMIT_SECRET', '')
    expect(() => fingerprint('reservations', { party: 2 })).toThrow(RateLimitUnavailable)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('once and storedReply', url), () => {
  let db: TestDatabase
  let app: pg.Pool

  beforeAll(async () => {
    db = await createTestDatabase()
    app = new pg.Pool({ connectionString: db.url('umbrista_app'), max: 10 })
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.idempotency_keys')
    await db.owner.query('delete from public.subscribers')
  })

  /** Signs an address up, once per key, the way a function would. */
  const signUp = (key: string, email: string) =>
    once(app, 'subscribers', key, fingerprint('subscribers', { email }), async (client) => {
      await client.query('insert into public.subscribers (email) values ($1) on conflict do nothing', [email])
      return { status: 201, body: { email } }
    })

  it('runs the work once, stores its reply, and gives the stored reply to a repeat', async () => {
    const first = await signUp(KEY, 'ines@example.com')
    expect(first).toEqual({ kind: 'created', reply: { status: 201, body: { email: 'ines@example.com' } } })
    const again = await signUp(KEY, 'ines@example.com')
    expect(again).toEqual({ kind: 'replay', reply: { status: 201, body: { email: 'ines@example.com' } } })
    const stored = await storedReply(app, 'subscribers', KEY, fingerprint('subscribers', { email: 'ines@example.com' }))
    expect(stored).toEqual({ kind: 'replay', reply: { status: 201, body: { email: 'ines@example.com' } } })
    const { rows } = await db.owner.query('select * from public.subscribers')
    expect(rows).toHaveLength(1)
  })

  it('creates one record under ten concurrent calls with the same key, and answers each the same', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => signUp(KEY, 'lia@example.com')))
    expect(results.filter((result) => result.kind === 'created')).toHaveLength(1)
    for (const result of results) expect(result).toMatchObject({ reply: { status: 201, body: { email: 'lia@example.com' } } })
    const { rows } = await db.owner.query('select * from public.idempotency_keys')
    expect(rows).toHaveLength(1)
  })

  it('refuses the same key with a different request, and never shows the first reply', async () => {
    await signUp(KEY, 'ines@example.com')
    expect(await signUp(KEY, 'teo@example.com')).toEqual({ kind: 'mismatch' })
    expect(await storedReply(app, 'subscribers', KEY, fingerprint('subscribers', { email: 'teo@example.com' }))).toEqual({
      kind: 'mismatch',
    })
    const { rows } = await db.owner.query<{ email: string }>('select email from public.subscribers')
    expect(rows.map((row) => row.email)).toEqual(['ines@example.com'])
  })

  it('keeps a key to its endpoint', async () => {
    await signUp(KEY, 'ines@example.com')
    expect(await storedReply(app, 'orders', KEY, fingerprint('orders', { email: 'ines@example.com' }))).toEqual({ kind: 'none' })
  })

  it('stores nothing when the work fails, so the key can be used again', async () => {
    const failing = once(app, 'subscribers', KEY, fingerprint('subscribers', { email: 'x' }), async () => {
      throw new Error('the work failed')
    })
    await expect(failing).rejects.toThrow('the work failed')
    const { rows } = await db.owner.query('select * from public.idempotency_keys')
    expect(rows).toHaveLength(0)
    expect((await signUp(KEY, 'ines@example.com')).kind).toBe('created')
  })

  it('keeps only the keyed hash of the request, and deletes keys older than 24 hours', async () => {
    await db.owner.query(
      `insert into public.idempotency_keys (scope, key, request, status, body, created_at) values
         ('subscribers', 'old-key-0000', $1, 201, '{}', now() - interval '25 hours'),
         ('subscribers', 'young-key-000', $1, 201, '{}', now() - interval '23 hours')`,
      ['a'.repeat(64)],
    )
    await signUp(KEY, 'ines@example.com')
    const { rows } = await db.owner.query<{ key: string; request: string }>('select key, request from public.idempotency_keys order by key')
    expect(rows.map((row) => row.key)).toEqual([KEY, 'young-key-000'])
    expect(rows[0]?.request).toMatch(/^[0-9a-f]{64}$/)
  })
})
