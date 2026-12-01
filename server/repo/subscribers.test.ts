import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDatabase, suiteName, testDatabaseUrl, type TestDatabase } from '../test-db'
import { addSubscriber } from './subscribers'

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('addSubscriber', url), () => {
  let db: TestDatabase
  let app: pg.Pool

  beforeAll(async () => {
    db = await createTestDatabase()
    app = new pg.Pool({ connectionString: db.url('umbrista_app'), max: 2 })
  }, 60_000)

  afterAll(async () => {
    await app?.end()
    await db?.drop()
  })

  it('keeps an address once, whatever its case, and says nothing about whether it was new', async () => {
    await expect(addSubscriber(app, 'ines@example.com')).resolves.toBeUndefined()
    await expect(addSubscriber(app, 'Ines@Example.com')).resolves.toBeUndefined()
    await expect(addSubscriber(app, 'teo@example.com')).resolves.toBeUndefined()
    const { rows } = await db.owner.query<{ email: string }>('select email from public.subscribers order by email')
    expect(rows.map((row) => row.email)).toEqual(['ines@example.com', 'teo@example.com'])
  })
})
