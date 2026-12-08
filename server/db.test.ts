import pg from 'pg'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHECK_TIMEOUT_MS, ROLE, WrongDatabaseRole, checkRole, closePools, pool, type Connecting } from './db.js'

// No connection is made here: a pg Pool connects only when it is first queried.
afterEach(async () => {
  await closePools()
  vi.unstubAllEnvs()
})

describe('pool', () => {
  it('uses DATABASE_URL for the app and DEMO_DATABASE_URL for the demo', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://umbrista_app@localhost:5432/umbrista')
    vi.stubEnv('DEMO_DATABASE_URL', 'postgres://umbrista_demo@localhost:5432/umbrista')
    expect(pool('app').options.connectionString).toBe('postgres://umbrista_app@localhost:5432/umbrista')
    expect(pool('demo').options.connectionString).toBe('postgres://umbrista_demo@localhost:5432/umbrista')
  })

  it('keeps one pool for each kind', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://umbrista_app@localhost:5432/umbrista')
    expect(pool('app')).toBe(pool('app'))
  })

  it('refuses to start without its connection string, and never falls back to the other', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://umbrista_app@localhost:5432/umbrista')
    vi.stubEnv('DEMO_DATABASE_URL', '')
    expect(() => pool('demo')).toThrow('DEMO_DATABASE_URL is not set')
  })
})

/** A stand-in pool whose connections say they are `user`; counts what it is asked. */
function fakePool(user: string | (() => Promise<string>)) {
  const query = vi.fn(async () => ({ rows: [{ current_user: typeof user === 'string' ? user : await user() }] }))
  const release = vi.fn()
  const client = { query, release } as unknown as pg.PoolClient
  const connect = vi.fn(async () => client)
  return { pool: { connect } as unknown as Connecting, connect, query, release, client }
}

describe('checkRole (audit L5)', () => {
  it('names the role each pool must be', () => {
    expect(ROLE).toEqual({ app: 'umbrista_app', demo: 'umbrista_demo' })
  })

  it('hands out connections once the role is right, and checks it only once', async () => {
    const fake = fakePool('umbrista_app')
    const guarded = checkRole(fake.pool, 'umbrista_app')
    expect(await guarded.connect()).toBe(fake.client)
    expect(await guarded.connect()).toBe(fake.client)
    expect(fake.query).toHaveBeenCalledTimes(1)
    expect(fake.query).toHaveBeenCalledWith({ text: 'select current_user', query_timeout: CHECK_TIMEOUT_MS })
    expect(CHECK_TIMEOUT_MS).toBe(5_000)
    expect(fake.release).toHaveBeenCalledTimes(1)
    expect(fake.release).toHaveBeenCalledWith()
  })

  it('refuses every use when the role is wrong, without naming it, and does not ask again', async () => {
    const fake = fakePool('neondb_owner')
    const guarded = checkRole(fake.pool, 'umbrista_app')
    for (let n = 0; n < 2; n++) {
      const error = await guarded.connect().then(
        () => undefined,
        (thrown: unknown) => thrown,
      )
      expect(error).toBeInstanceOf(WrongDatabaseRole)
      expect((error as Error).message).toBe('wrong database role')
      expect(String(error)).not.toMatch(/neondb_owner|umbrista_app/)
    }
    expect(fake.query).toHaveBeenCalledTimes(1)
    // Only the check's own connection was ever made, and it went back to the pool.
    expect(fake.connect).toHaveBeenCalledTimes(1)
    expect(fake.release).toHaveBeenCalledTimes(1)
  })

  it('refuses through the callback form too, which Pool.query uses', async () => {
    const guarded = checkRole(fakePool('postgres').pool, 'umbrista_demo')
    const error = await new Promise((resolve) => guarded.connect((thrown) => resolve(thrown)))
    expect(error).toBeInstanceOf(WrongDatabaseRole)
  })

  it('tries the check again after a failure that is not an answer', async () => {
    let calls = 0
    const fake = fakePool(async () => {
      calls += 1
      if (calls === 1) throw Object.assign(new Error('connection dropped'), { code: '08006' })
      return 'umbrista_app'
    })
    const guarded = checkRole(fake.pool, 'umbrista_app')
    await expect(guarded.connect()).rejects.toThrow('connection dropped')
    // The broken connection is destroyed (released with its error), never kept idle.
    expect(fake.release).toHaveBeenNthCalledWith(1, expect.objectContaining({ message: 'connection dropped' }))
    expect(await guarded.connect()).toBe(fake.client)
    expect(fake.query).toHaveBeenCalledTimes(2)
  })

  it('gives up on a check with no answer once its timeout passes, and tries again on the next use (review m1)', async () => {
    let calls = 0
    // As pg does with `query_timeout`: a query that never answers is rejected once the time is up.
    const fake = fakePool(async () => {
      calls += 1
      if (calls === 1) throw new Error('Query read timeout')
      return 'umbrista_app'
    })
    const guarded = checkRole(fake.pool, 'umbrista_app')
    await expect(guarded.connect()).rejects.toThrow('Query read timeout')
    expect(fake.query.mock.calls[0]).toEqual([{ text: 'select current_user', query_timeout: CHECK_TIMEOUT_MS }])
    expect(fake.release).toHaveBeenNthCalledWith(1, expect.objectContaining({ message: 'Query read timeout' }))
    expect(await guarded.connect()).toBe(fake.client)
  })

  it('runs one check for callers that arrive together on first use (review m6)', async () => {
    const fake = fakePool('umbrista_app')
    const guarded = checkRole(fake.pool, 'umbrista_app')
    const clients = await Promise.all([guarded.connect(), guarded.connect(), guarded.connect()])
    expect(clients).toEqual([fake.client, fake.client, fake.client])
    expect(fake.query).toHaveBeenCalledTimes(1)
  })

  it('lets a real pg Pool’s query through once the role is right (review m6)', async () => {
    const real = new pg.Pool({ connectionString: 'postgres://umbrista_app@localhost:5432/umbrista' })
    type Answer = (error: Error | undefined, result?: unknown) => void
    const client = {
      // The check sends a config and awaits; pg's Pool.query sends text, values and a callback.
      query: vi.fn((_query: unknown, _values?: unknown, callback?: Answer) => {
        if (typeof callback === 'function') return callback(undefined, { rows: [{ answer: 1 }] })
        return Promise.resolve({ rows: [{ current_user: 'umbrista_app' }] })
      }),
      release: vi.fn(),
      once: vi.fn(),
      removeListener: vi.fn(),
    }
    const connect = vi.fn((callback?: (error: Error | undefined, client: unknown, done: () => void) => void) => {
      if (!callback) return Promise.resolve(client)
      callback(undefined, client, () => {})
      return undefined
    })
    vi.spyOn(real, 'connect').mockImplementation(connect as never)
    const guarded = checkRole(real, 'umbrista_app')
    await expect(guarded.query('select 1')).resolves.toEqual({ rows: [{ answer: 1 }] })
    expect(client.query).toHaveBeenCalledTimes(2)
    expect(client.query.mock.calls[1]?.[0]).toBe('select 1')
    expect(connect).toHaveBeenCalledTimes(2)
    await real.end()
  })

  it('guards a real pg Pool, whose query runs through connect', async () => {
    const real = new pg.Pool({ connectionString: 'postgres://umbrista_app@localhost:5432/umbrista' })
    const fake = fakePool('neondb_owner')
    vi.spyOn(real, 'connect').mockImplementation(fake.connect as never)
    const guarded = checkRole(real, 'umbrista_app')
    await expect(guarded.query('select 1')).rejects.toThrow(WrongDatabaseRole)
    expect(fake.query).toHaveBeenCalledTimes(1)
    expect(fake.query).not.toHaveBeenCalledWith('select 1')
    await real.end()
  })

  it('is applied to both pools', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://umbrista_app@localhost:5432/umbrista')
    vi.stubEnv('DEMO_DATABASE_URL', 'postgres://umbrista_demo@localhost:5432/umbrista')
    expect(Object.hasOwn(pool('app'), 'connect')).toBe(true)
    expect(Object.hasOwn(pool('demo'), 'connect')).toBe(true)
  })
})
