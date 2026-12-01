import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isCode } from '../../shared/codes'
import { createTestDatabase, suiteName, testDatabaseUrl, type TestDatabase } from '../test-db'
import { insertReservation } from './reservations'

const url = testDatabaseUrl()

describe.skipIf(!url)(suiteName('insertReservation', url), () => {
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

  it('stores the night, the arrival, the party, the name and the phone under a new code', async () => {
    const client = await app.connect()
    let code: string
    try {
      await client.query('begin')
      code = await insertReservation(client, {
        night: '2026-12-01',
        arrivesAt: new Date('2026-12-02T01:30:00Z'),
        party: 4,
        name: 'Ines Duarte',
        phone: '+351 912 345 678',
      })
      await client.query('commit')
    } finally {
      client.release()
    }
    expect(isCode(code)).toBe(true)
    const { rows } = await db.owner.query(
      `select code, to_char(night, 'YYYY-MM-DD') as night, arrives_at, party, name, phone, status from public.reservations`,
    )
    expect(rows).toEqual([
      {
        code,
        night: '2026-12-01',
        arrives_at: new Date('2026-12-02T01:30:00Z'),
        party: 4,
        name: 'Ines Duarte',
        phone: '+351 912 345 678',
        status: 'booked',
      },
    ])
  })
})
