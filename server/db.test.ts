import pg from 'pg'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ROLE, WrongDatabaseRole, checkRole, closePools, pool, type Connecting } from './db.js'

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
    expect(fake.query).toHaveBeenCalledWith('select current_user')
    expect(fake.release).toHaveBeenCalledTimes(1)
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
    expect(await guarded.connect()).toBe(fake.client)
    expect(fake.query).toHaveBeenCalledTimes(2)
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
