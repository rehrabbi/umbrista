import { afterEach, describe, expect, it, vi } from 'vitest'
import { closePools, pool } from './db.js'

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
