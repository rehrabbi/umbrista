import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '../server/http.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../server/test-db.js'
import { call } from '../server/test-http.js'
import { subscribers } from './subscribers.js'

const TEST_SECRET = 'test-only-'.padEnd(48, 'x')

beforeEach(() => {
  vi.stubEnv('RATE_LIMIT_SECRET', TEST_SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/subscribers, refused before anything is stored', () => {
  const database = { query: vi.fn().mockResolvedValue({ rows: [] }), connect: vi.fn() }
  const handler = subscribers({ pool: () => database })

  afterEach(() => {
    expect(database.connect).not.toHaveBeenCalled()
  })

  it('refuses a POST from another site’s page with 403, before any lookup or claim (audit L2)', async () => {
    const untouched = { query: vi.fn(), connect: vi.fn() }
    const guarded = subscribers({ pool: () => untouched })
    const sent = await call(guarded, { email: 'ines@example.com' }, { headers: { host: 'umbrista.example', origin: 'https://evil.example' } })
    expect(sent).toMatchObject({ status: 403, body: { error: MESSAGES.crossSite } })
    expect(untouched.query).not.toHaveBeenCalled()
    expect(untouched.connect).not.toHaveBeenCalled()
  })

  it('refuses an address that does not look right, with a field message', async () => {
    const sent = await call(handler, { email: 'ines@' })
    expect(sent).toMatchObject({ status: 422, body: { error: MESSAGES.invalid, fields: { email: 'That email address does not look right.' } } })
  })

  it('takes an email address and nothing else', async () => {
    expect((await call(handler, { email: 'ines@example.com', name: 'Ines' })).status).toBe(422)
    expect((await call(handler, {})).body).toMatchObject({ fields: { email: 'Leave an email address.' } })
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('POST /api/subscribers', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  const handler = () => subscribers({ pool: () => app })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 5)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.subscribers; delete from public.idempotency_keys; delete from public.rate_limits')
  })

  it('answers a new address and one already on the list the same way, so it reveals nothing', async () => {
    const fresh = await call(handler(), { email: 'ines@example.com' })
    const known = await call(handler(), { email: 'INES@example.com' })
    expect(fresh).toEqual({ status: 201, headers: expect.any(Object), body: {} })
    expect(known).toEqual(fresh)
    const { rows } = await db.owner.query<{ email: string }>('select email from public.subscribers')
    expect(rows).toEqual([{ email: 'ines@example.com' }])
  })

  it('stores one sign-up for the same Idempotency-Key sent twice', async () => {
    const key = crypto.randomUUID()
    expect((await call(handler(), { email: 'teo@example.com' }, { key })).status).toBe(201)
    expect((await call(handler(), { email: 'teo@example.com' }, { key })).status).toBe(201)
    expect((await call(handler(), { email: 'lia@example.com' }, { key })).status).toBe(422)
    const { rows } = await db.owner.query<{ email: string }>('select email from public.subscribers')
    expect(rows).toEqual([{ email: 'teo@example.com' }])
  })

  it('takes five sign-ups an hour from one visitor, and refuses the sixth', async () => {
    for (let n = 0; n < 5; n++) expect((await call(handler(), { email: `guest${n}@example.com` })).status).toBe(201)
    expect((await call(handler(), { email: 'guest5@example.com' })).status).toBe(429)
  })
})
