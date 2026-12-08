import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '../../server/http.js'
import { DUMMY_HASH, hashPassword, verifyPassword } from '../../server/password.js'
import { accountKey, type Queryable } from '../../server/ratelimit.js'
import { hashToken } from '../../server/session.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../../server/test-db.js'
import { call } from '../../server/test-http.js'
import { login } from './login.js'

const TEST_SECRET = 'test-only-'.padEnd(48, 'x')
const STAFF_ID = '7d3b3a2e-6f1c-4b8e-9a51-0c2f3d4e5f60'
const EMAIL = 'mara@example.com'
const PASSWORD = 'correct horse battery staple'
/** The lowest bcrypt cost, so the tests stay quick. Production hashes at 12. */
const TEST_COST = 4
const SAME_SITE = { host: 'umbrista.example', origin: 'https://umbrista.example' }

const COOKIE = /^__Host-umbrista_session=([A-Za-z0-9_-]{43}); HttpOnly; Secure; SameSite=Lax; Path=\/; Max-Age=604800$/

const signIn = (handler: ReturnType<typeof login>, body: unknown, options: Parameters<typeof call>[2] = {}) =>
  call(handler, body, { key: null, headers: SAME_SITE, ...options })

beforeEach(() => {
  vi.stubEnv('RATE_LIMIT_SECRET', TEST_SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

/**
 * A stand-in database that answers the queries sign-in makes: the rate limit (first call of the
 * window), the staff lookup (`staff`, or nobody), and the new session.
 */
function database(staff: { id: string; passwordHash: string } | null) {
  const query = vi.fn(async (sql: string, _params?: unknown[]) => {
    if (sql.includes('rate_limits')) return { rows: [{ count: 1, retry_after: 0 }], rowCount: 1 }
    if (sql.includes('from public.staff')) {
      return staff ? { rows: [{ id: staff.id, password_hash: staff.passwordHash }], rowCount: 1 } : { rows: [], rowCount: 0 }
    }
    return { rows: [], rowCount: 1 }
  })
  return { query, pool: () => ({ query }) as unknown as Queryable }
}

describe('POST /api/staff/login, refused before anything is read', () => {
  const db = database(null)
  const handler = login({ pool: db.pool })

  afterEach(() => {
    expect(db.query).not.toHaveBeenCalled()
  })

  it('takes POST only', async () => {
    const sent = await signIn(handler, { email: EMAIL, password: PASSWORD }, { method: 'GET' })
    expect(sent).toMatchObject({ status: 405, headers: { allow: 'POST' } })
  })

  it('refuses a request from another site with 403', async () => {
    const sent = await signIn(handler, { email: EMAIL, password: PASSWORD }, { headers: { host: 'umbrista.example', origin: 'https://evil.example' } })
    expect(sent).toMatchObject({ status: 403, body: { error: MESSAGES.crossSite } })
  })

  it('needs a JSON body with an email and a password, and nothing else', async () => {
    expect((await signIn(handler, 'email=mara')).status).toBe(400)
    expect((await signIn(handler, { email: EMAIL, password: PASSWORD }, { headers: { ...SAME_SITE, 'content-type': 'text/plain' } })).status).toBe(400)
    expect((await signIn(handler, { email: EMAIL })).status).toBe(400)
    expect((await signIn(handler, { email: EMAIL, password: '' })).status).toBe(400)
    expect((await signIn(handler, { email: EMAIL, password: 'x'.repeat(201) })).status).toBe(400)
    expect((await signIn(handler, { email: 'x'.repeat(255), password: PASSWORD })).status).toBe(400)
    expect((await signIn(handler, { email: EMAIL, password: PASSWORD, admin: true })).status).toBe(400)
  })

  it('refuses an email create-staff would not accept, such as one spelt with İ, before any rate limit (review m3)', async () => {
    for (const email of ['mİra@example.com', 'MİRA@EXAMPLE.COM', 'mira', 'mira@', 'mira@exämple.com']) {
      expect((await signIn(handler, { email, password: PASSWORD })).status, email).toBe(400)
    }
  })
})

describe('POST /api/staff/login, the same work and the same reply for a wrong password and an unknown email', () => {
  let passwordHash: string

  beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD, TEST_COST)
  })

  it('runs bcrypt exactly once for an unknown email, against the dummy hash, and answers 401', async () => {
    const verify = vi.fn(verifyPassword)
    const sent = await signIn(login({ pool: database(null).pool, verify }), { email: EMAIL, password: PASSWORD })
    expect(verify).toHaveBeenCalledTimes(1)
    expect(verify).toHaveBeenCalledWith(PASSWORD, DUMMY_HASH)
    expect(sent).toMatchObject({ status: 401, body: { error: MESSAGES.signIn } })
    expect(sent.headers['set-cookie']).toBeUndefined()
  })

  it('runs bcrypt exactly once for a wrong password, and answers the same 401', async () => {
    const verify = vi.fn(verifyPassword)
    const unknown = await signIn(login({ pool: database(null).pool }), { email: EMAIL, password: 'wrong' })
    const wrong = await signIn(login({ pool: database({ id: STAFF_ID, passwordHash }).pool, verify }), { email: EMAIL, password: 'wrong' })
    expect(verify).toHaveBeenCalledTimes(1)
    expect(verify).toHaveBeenCalledWith('wrong', passwordHash)
    expect(wrong.status).toBe(401)
    expect(wrong.body).toEqual(unknown.body)
    expect(wrong.body).toEqual({ error: 'That email and password do not match.' })
    expect(wrong.headers['set-cookie']).toBeUndefined()
  })

  it('signs in with the right password: 204, and the session cookie', async () => {
    const db = database({ id: STAFF_ID, passwordHash })
    const sent = await signIn(login({ pool: db.pool }), { email: EMAIL, password: PASSWORD })
    expect(sent.status).toBe(204)
    expect(sent.headers['set-cookie']).toMatch(COOKIE)
    expect(sent.headers['cache-control']).toBe('no-store')
    const [, token] = COOKIE.exec(sent.headers['set-cookie'] ?? '') ?? []
    const insert = db.query.mock.calls.find(([sql]) => sql.includes('insert into public.sessions'))
    expect(insert?.[1]).toEqual([hashToken(token ?? ''), STAFF_ID, false, 604800])
  })

  it('counts every attempt against the email address too, by its keyed hash, before bcrypt (audit L3)', async () => {
    for (const staff of [{ id: STAFF_ID, passwordHash }, null]) {
      const db = database(staff)
      const verify = vi.fn(verifyPassword)
      await signIn(login({ pool: db.pool, verify }), { email: ' Mara@Example.com ', password: 'wrong' })
      const limits = db.query.mock.calls.filter(([sql]) => sql.includes('insert into public.rate_limits'))
      expect(limits.map(([, params]) => params?.[1])).toEqual(['staff-login', 'staff-login-account'])
      expect(limits[1]?.[1]?.[0]).toBe(accountKey(EMAIL))
      expect(JSON.stringify(db.query.mock.calls.filter(([sql]) => sql.includes('rate_limits')))).not.toMatch(/mara/i)
      expect(verify).toHaveBeenCalledTimes(1)
    }
  })

  it('answers an email address over its limit with 429 and Retry-After, before bcrypt', async () => {
    const query = vi.fn(async (sql: string, params?: unknown[]) => {
      if (sql.includes('rate_limits')) {
        const overAccount = params?.[1] === 'staff-login-account'
        return { rows: [{ count: overAccount ? 21 : 1, retry_after: overAccount ? 3000 : 0 }], rowCount: 1 }
      }
      return { rows: [], rowCount: 0 }
    })
    const verify = vi.fn(verifyPassword)
    const sent = await signIn(login({ pool: () => ({ query }) as unknown as Queryable, verify }), { email: EMAIL, password: PASSWORD })
    expect(sent).toMatchObject({ status: 429, body: { error: MESSAGES.tooMany }, headers: { 'retry-after': '3000' } })
    expect(verify).not.toHaveBeenCalled()
    expect(query.mock.calls.some(([sql]) => sql.includes('from public.staff'))).toBe(false)
  })

  it('never logs the email or the password, even when it fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = { query: vi.fn().mockRejectedValue(Object.assign(new Error(`no staff called ${EMAIL}`), { code: '08006' })) }
    const sent = await signIn(login({ pool: () => broken }), { email: EMAIL, password: PASSWORD })
    expect(sent).toMatchObject({ status: 500, body: { error: MESSAGES.server } })
    expect(log).toHaveBeenCalled()
    expect(log.mock.calls.join(' ')).not.toMatch(/mara|correct horse/)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('POST /api/staff/login', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let staffId: string
  const handler = () => login({ pool: () => app })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 4)
    const { rows } = await db.owner.query<{ id: string }>(
      'insert into public.staff (email, name, password_hash) values ($1, $2, $3) returning id',
      ['Mara@Example.com', 'Mara Quint', await hashPassword(PASSWORD, TEST_COST)],
    )
    staffId = rows[0]!.id
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.sessions; delete from public.rate_limits')
  })

  const sessions = async () => (await db.owner.query<{ token_hash: string; staff_id: string }>('select token_hash, staff_id from public.sessions')).rows

  it('signs in whatever the email’s case, and stores only the hash of the cookie’s token', async () => {
    const sent = await signIn(handler(), { email: ' mara@EXAMPLE.com ', password: PASSWORD })
    expect(sent.status).toBe(204)
    const [, token = ''] = COOKIE.exec(sent.headers['set-cookie'] ?? '') ?? []
    expect(await sessions()).toEqual([{ token_hash: hashToken(token), staff_id: staffId }])
  })

  it('answers a wrong password and an unknown email with the same 401, and starts no session', async () => {
    const wrong = await signIn(handler(), { email: EMAIL, password: 'not the password' })
    const unknown = await signIn(handler(), { email: 'nobody@example.com', password: PASSWORD })
    expect(wrong).toMatchObject({ status: 401, body: { error: MESSAGES.signIn } })
    expect(unknown.status).toBe(401)
    expect(unknown.body).toEqual(wrong.body)
    expect(await sessions()).toEqual([])
  })

  it('refuses the 11th sign-in in 15 minutes from one visitor with 429, even with the right password', async () => {
    for (let n = 0; n < 10; n++) {
      expect((await signIn(handler(), { email: EMAIL, password: `guess ${n}` })).status).toBe(401)
    }
    const eleventh = await signIn(handler(), { email: EMAIL, password: PASSWORD })
    expect(eleventh).toMatchObject({ status: 429, body: { error: MESSAGES.tooMany } })
    const wait = Number(eleventh.headers['retry-after'])
    expect(wait).toBeGreaterThan(800)
    expect(wait).toBeLessThanOrEqual(900)
    expect(await sessions()).toEqual([])
    // Another visitor is counted on their own.
    expect((await signIn(handler(), { email: EMAIL, password: PASSWORD }, { ip: '198.51.100.20' })).status).toBe(204)
  })

  it('counts sign-ins apart from the forms, per visitor and per account', async () => {
    await signIn(handler(), { email: EMAIL, password: PASSWORD })
    const { rows } = await db.owner.query<{ bucket: string; count: number }>('select bucket, count from public.rate_limits order by bucket')
    expect(rows).toEqual([
      { bucket: 'staff-login', count: 1 },
      { bucket: 'staff-login-account', count: 1 },
    ])
  })

  it('refuses the 21st sign-in in an hour on one account from different visitors with 429, even with the right password (audit L3)', async () => {
    for (let n = 0; n < 20; n++) {
      expect((await signIn(handler(), { email: EMAIL, password: `guess ${n}` }, { ip: `198.51.100.${n + 1}` })).status).toBe(401)
    }
    const twentyFirst = await signIn(handler(), { email: 'MARA@example.com', password: PASSWORD }, { ip: '198.51.100.21' })
    expect(twentyFirst).toMatchObject({ status: 429, body: { error: MESSAGES.tooMany } })
    const wait = Number(twentyFirst.headers['retry-after'])
    expect(wait).toBeGreaterThan(3500)
    expect(wait).toBeLessThanOrEqual(3600)
    expect(await sessions()).toEqual([])
    // Another account is counted on its own.
    expect((await signIn(handler(), { email: 'nobody@example.com', password: PASSWORD }, { ip: '198.51.100.22' })).status).toBe(401)
  })

  it('counts an unknown email the same way, and stores only keyed hashes', async () => {
    // An unknown email is compared against DUMMY_HASH at the production cost (12); 21 of those
    // would outrun the test's time limit, and the count is what is tested here, not bcrypt.
    const quick = login({ pool: () => app, verify: async () => false })
    for (let n = 0; n < 20; n++) {
      expect((await signIn(quick, { email: 'nobody@example.com', password: `guess ${n}` }, { ip: `192.0.2.${n + 1}` })).status).toBe(401)
    }
    const twentyFirst = await signIn(quick, { email: 'nobody@example.com', password: PASSWORD }, { ip: '192.0.2.21' })
    expect(twentyFirst).toMatchObject({ status: 429, body: { error: MESSAGES.tooMany } })
    const { rows } = await db.owner.query<{ key: string }>("select key from public.rate_limits where bucket = 'staff-login-account'")
    expect(rows).toEqual([{ key: accountKey('nobody@example.com') }])
    expect(JSON.stringify(rows)).not.toMatch(/nobody/)
  })
})
