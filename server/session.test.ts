import { createHash } from 'node:crypto'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CLEARED_COOKIE,
  DEMO_SESSION_SECONDS,
  SESSION_COOKIE,
  STAFF_SESSION_SECONDS,
  createSession,
  endSession,
  hashToken,
  readSession,
  sessionCookie,
  sessionToken,
} from './session.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from './test-db.js'

/** A well-formed token: 32 bytes, base64url, 43 characters. */
const TOKEN = 'A'.repeat(42) + 'Q'

const withCookie = (cookie: string) => ({ headers: { cookie } })

describe('the session cookie', () => {
  it('is HttpOnly, Secure, SameSite=Lax, for the whole site, for 7 days', () => {
    expect(SESSION_COOKIE).toBe('__Host-umbrista_session')
    expect(STAFF_SESSION_SECONDS).toBe(7 * 24 * 60 * 60)
    expect(sessionCookie(TOKEN, false)).toBe(
      `__Host-umbrista_session=${TOKEN}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${STAFF_SESSION_SECONDS}`,
    )
  })

  it('lasts 2 hours for a demo session', () => {
    expect(DEMO_SESSION_SECONDS).toBe(2 * 60 * 60)
    expect(sessionCookie(TOKEN, true)).toContain(`Max-Age=${DEMO_SESSION_SECONDS}`)
  })

  it('is cleared with Max-Age=0 and the same attributes', () => {
    expect(CLEARED_COOKIE).toBe('__Host-umbrista_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0')
  })

  it('is read from the Cookie header among other cookies', () => {
    expect(sessionToken({ cookie: `theme=dark; __Host-umbrista_session=${TOKEN}; other=1` })).toBe(TOKEN)
    expect(sessionToken({ cookie: `__Host-umbrista_session=${TOKEN}` })).toBe(TOKEN)
  })

  it('is refused when missing or malformed', () => {
    expect(sessionToken({})).toBeNull()
    expect(sessionToken({ cookie: 'theme=dark' })).toBeNull()
    expect(sessionToken({ cookie: '__Host-umbrista_session=' })).toBeNull()
    expect(sessionToken({ cookie: '__Host-umbrista_session=short' })).toBeNull()
    expect(sessionToken({ cookie: `__Host-umbrista_session=${TOKEN.slice(1)}+` })).toBeNull()
    expect(sessionToken({ cookie: `x__Host-umbrista_session=${TOKEN}` })).toBeNull()
  })

  it('is not read under the old name without the __Host- prefix (audit L10)', async () => {
    expect(sessionToken({ cookie: `umbrista_session=${TOKEN}` })).toBeNull()
    expect(sessionToken({ cookie: `theme=dark; umbrista_session=${TOKEN}` })).toBeNull()
    const db = { query: vi.fn() }
    expect(await readSession(withCookie(`umbrista_session=${TOKEN}`), db)).toBeNull()
    expect(db.query).not.toHaveBeenCalled()
  })

  it('is stored only as its SHA-256, in hex', () => {
    expect(hashToken(TOKEN)).toBe(createHash('sha256').update(TOKEN).digest('hex'))
    expect(hashToken(TOKEN)).toMatch(/^[0-9a-f]{64}$/)
  })

  it('asks the database nothing when there is no well-formed cookie', async () => {
    const db = { query: vi.fn() }
    expect(await readSession(withCookie('__Host-umbrista_session=nope'), db)).toBeNull()
    expect(await readSession({ headers: {} }, db)).toBeNull()
    expect(db.query).not.toHaveBeenCalled()
  })

  it('refuses a staff session without a staff member, and a demo session with one', async () => {
    const db = { query: vi.fn() }
    await expect(createSession(null, false, db)).rejects.toThrow(TypeError)
    await expect(createSession('7d3b3a2e-6f1c-4b8e-9a51-0c2f3d4e5f60', true, db)).rejects.toThrow(TypeError)
    expect(db.query).not.toHaveBeenCalled()
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('sessions', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let staffId: string

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 4)
    const { rows } = await db.owner.query<{ id: string }>(
      `insert into public.staff (email, name, password_hash) values ('mara@example.com', 'Mara Quint', 'x') returning id`,
    )
    staffId = rows[0]!.id
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  beforeEach(async () => {
    await db.owner.query('delete from public.sessions')
  })

  it('creates a session with a 32-byte random token, and keeps only its hash for 7 days', async () => {
    const token = await createSession(staffId, false, app)
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(Buffer.from(token, 'base64url')).toHaveLength(32)
    const { rows } = await db.owner.query<{ token_hash: string; staff_id: string; demo: boolean; days: number }>(
      `select token_hash, staff_id, demo, round(extract(epoch from expires_at - created_at) / 86400)::int as days
       from public.sessions`,
    )
    expect(rows).toEqual([{ token_hash: hashToken(token), staff_id: staffId, demo: false, days: 7 }])
    expect(JSON.stringify(rows)).not.toContain(token)
  })

  it('reads a live session back from its cookie', async () => {
    const token = await createSession(staffId, false, app)
    expect(await readSession(withCookie(`__Host-umbrista_session=${token}`), app)).toEqual({ staffId, demo: false })
  })

  it('reads a demo session as demo, with no staff member', async () => {
    const token = await createSession(null, true, app)
    expect(await readSession(withCookie(`__Host-umbrista_session=${token}`), app)).toEqual({ staffId: null, demo: true })
  })

  it('refuses an expired session, and a token it never made', async () => {
    const token = await createSession(staffId, false, app)
    await db.owner.query(`update public.sessions set expires_at = now() - interval '1 second'`)
    expect(await readSession(withCookie(`__Host-umbrista_session=${token}`), app)).toBeNull()
    expect(await readSession(withCookie(`__Host-umbrista_session=${TOKEN}`), app)).toBeNull()
  })

  it('ends a session by deleting its row', async () => {
    const token = await createSession(staffId, false, app)
    const other = await createSession(staffId, false, app)
    await endSession(withCookie(`__Host-umbrista_session=${token}`), app)
    const { rows } = await db.owner.query<{ token_hash: string }>('select token_hash from public.sessions')
    expect(rows).toEqual([{ token_hash: hashToken(other) }])
    expect(await readSession(withCookie(`__Host-umbrista_session=${token}`), app)).toBeNull()
  })
})
