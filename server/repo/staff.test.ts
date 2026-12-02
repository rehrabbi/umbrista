import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDatabase, sqlState, suiteName, testDatabaseUrl, testPool, type TestDatabase } from '../test-db.js'
import { findStaff, insertStaff, staffName } from './staff.js'

const UNIQUE_VIOLATION = '23505'
const PERMISSION_DENIED = '42501'

const url = testDatabaseUrl()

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
