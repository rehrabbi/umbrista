import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '../../server/http.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../../server/test-db.js'
import { call } from '../../server/test-http.js'
import { addStaff, signedIn } from '../../server/test-staff.js'
import { me } from './me.js'

const get = (handler: ReturnType<typeof me>, headers: Record<string, string> = {}) =>
  call(handler, null, { method: 'GET', key: null, url: '/api/staff/me', headers })

describe('GET /api/staff/me, without a session', () => {
  it('takes GET only', async () => {
    const sent = await call(me({ pool: () => ({ query: vi.fn() }) }), {}, { key: null })
    expect(sent).toMatchObject({ status: 405, headers: { allow: 'GET' } })
  })

  it('answers 401 without a well-formed cookie, and asks the database nothing', async () => {
    const db = { query: vi.fn() }
    expect(await get(me({ pool: () => db }))).toMatchObject({ status: 401, body: { error: MESSAGES.unauthorized } })
    expect(await get(me({ pool: () => db }), { cookie: '__Host-umbrista_session=forged' })).toMatchObject({ status: 401 })
    expect(db.query).not.toHaveBeenCalled()
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('GET /api/staff/me', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let staffId: string
  const handler = () => me({ pool: () => app })

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 4)
    staffId = await addStaff(db.owner)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  it('names the signed-in staff member, never cached', async () => {
    const sent = await get(handler(), await signedIn(app, staffId))
    expect(sent).toMatchObject({ status: 200, body: { demo: false, name: 'Mara Quint' } })
    expect(sent.headers['cache-control']).toBe('no-store')
  })

  it('refuses an expired session', async () => {
    const headers = await signedIn(app, staffId)
    await db.owner.query(`update public.sessions set expires_at = now() - interval '1 second'`)
    expect(await get(handler(), headers)).toMatchObject({ status: 401, body: { error: MESSAGES.unauthorized } })
  })

  it('says a demo session is a demo, and does not fail on it', async () => {
    const sent = await get(handler(), await signedIn(app, null))
    expect(sent).toMatchObject({ status: 200, body: { demo: true } })
  })
})
