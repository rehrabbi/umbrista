import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MESSAGES } from '../../server/http.js'
import { hashToken } from '../../server/session.js'
import { createTestDatabase, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../../server/test-db.js'
import { call } from '../../server/test-http.js'
import { SAME_SITE, addStaff, signedIn } from '../../server/test-staff.js'
import { me } from './me.js'
import { logout } from './logout.js'

const CLEARED = '__Host-umbrista_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'

const signOut = (handler: ReturnType<typeof logout>, headers: Record<string, string> = { ...SAME_SITE }) =>
  call(handler, {}, { key: null, url: '/api/staff/logout', headers })

describe('POST /api/staff/logout, without a session', () => {
  it('takes POST only, and refuses another site with 403', async () => {
    const db = { query: vi.fn() }
    expect(await call(logout({ pool: () => db }), null, { method: 'GET', key: null })).toMatchObject({ status: 405 })
    const crossSite = await signOut(logout({ pool: () => db }), { host: 'umbrista.example', origin: 'https://evil.example', cookie: '__Host-umbrista_session=' + 'A'.repeat(43) })
    expect(crossSite).toMatchObject({ status: 403, body: { error: MESSAGES.crossSite } })
    expect(crossSite.headers['set-cookie']).toBeUndefined()
    expect(db.query).not.toHaveBeenCalled()
  })

  it('needs a JSON body, as every staff POST does, so a plain cross-site form cannot sign anyone out', async () => {
    const db = { query: vi.fn() }
    const cookie = '__Host-umbrista_session=' + 'A'.repeat(43)
    for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x']) {
      const sent = await signOut(logout({ pool: () => db }), { ...SAME_SITE, cookie, 'content-type': type })
      expect(sent, type).toMatchObject({ status: 400, body: { error: MESSAGES.badRequest } })
      expect(sent.headers['set-cookie'], type).toBeUndefined()
    }
    expect(db.query).not.toHaveBeenCalled()
  })

  it('answers 204 and clears the cookie even when there is no session', async () => {
    const sent = await signOut(logout({ pool: () => ({ query: vi.fn() }) }))
    expect(sent.status).toBe(204)
    expect(sent.headers['set-cookie']).toBe(CLEARED)
  })
})

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('POST /api/staff/logout', url), () => {
  let db: TestDatabase
  let app: pg.Pool
  let staffId: string

  beforeAll(async () => {
    db = await createTestDatabase()
    app = testPool(db, 'umbrista_app', 4)
    staffId = await addStaff(db.owner)
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  it('deletes the stored session and clears the cookie, so the cookie no longer signs anyone in', async () => {
    const headers = await signedIn(app, staffId)
    const kept = await signedIn(app, staffId)
    const sent = await signOut(logout({ pool: () => app }), headers)
    expect(sent.status).toBe(204)
    expect(sent.headers['set-cookie']).toBe(CLEARED)

    const token = headers.cookie?.split('=')[1] ?? ''
    const { rows } = await db.owner.query<{ token_hash: string }>('select token_hash from public.sessions')
    expect(rows.map((row) => row.token_hash)).toEqual([hashToken(kept.cookie?.split('=')[1] ?? '')])
    expect(rows.map((row) => row.token_hash)).not.toContain(hashToken(token))

    const after = await call(me({ pool: () => app }), null, { method: 'GET', key: null, headers })
    expect(after.status).toBe(401)
  })
})
