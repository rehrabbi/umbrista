import bcrypt from 'bcryptjs'
import { describe, expect, it } from 'vitest'
import { COST, DUMMY_HASH, hashPassword, verifyPassword } from './password'

/** The lowest cost bcrypt takes, so the tests stay quick. Production uses COST. */
const TEST_COST = 4

describe('passwords', () => {
  it('hashes at cost 12 unless told otherwise', () => {
    expect(COST).toBe(12)
  })

  it('hashes with bcrypt and a fresh salt, and verifies only the same password', async () => {
    const first = await hashPassword('a long staff password', TEST_COST)
    const second = await hashPassword('a long staff password', TEST_COST)
    expect(first).toMatch(/^\$2b\$04\$[./A-Za-z0-9]{53}$/)
    expect(second).not.toBe(first)
    expect(await verifyPassword('a long staff password', first)).toBe(true)
    expect(await verifyPassword('a long staff passworD', first)).toBe(false)
    expect(await verifyPassword('', first)).toBe(false)
  })

  it('refuses a cost outside 4 to 15', async () => {
    await expect(hashPassword('a long staff password', 3)).rejects.toThrow(RangeError)
    await expect(hashPassword('a long staff password', 16)).rejects.toThrow(RangeError)
  })

  it('keeps a dummy hash at the real cost, which no password matches', async () => {
    expect(bcrypt.getRounds(DUMMY_HASH)).toBe(COST)
    expect(await verifyPassword('a long staff password', DUMMY_HASH)).toBe(false)
  })

  it('answers false, never throws, for a stored hash that is not one', async () => {
    expect(await verifyPassword('a long staff password', 'not a hash')).toBe(false)
  })
})
