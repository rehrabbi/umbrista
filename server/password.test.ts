import bcrypt from 'bcryptjs'
import { describe, expect, it } from 'vitest'
import { COST, DUMMY_HASH, MIN_PASSWORD, hashPassword, passwordProblem, verifyPassword } from './password.js'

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
    // A full 60-character bcrypt hash: bcryptjs answers false at once, with no work, for any other
    // length, which would make an unknown email quicker to refuse than a known one.
    expect(DUMMY_HASH).toMatch(/^\$2b\$12\$[./A-Za-z0-9]{53}$/)
    expect(bcrypt.getRounds(DUMMY_HASH)).toBe(COST)
    expect(await verifyPassword('a long staff password', DUMMY_HASH)).toBe(false)
  })

  it('answers false, never throws, for a stored hash that is not one', async () => {
    expect(await verifyPassword('a long staff password', 'not a hash')).toBe(false)
  })

  it('takes a new password of 12 characters or more, typed the same twice', () => {
    expect(MIN_PASSWORD).toBe(12)
    expect(passwordProblem('twelve chars', 'twelve chars')).toBeNull()
    expect(passwordProblem('eleven char', 'eleven char')).toMatch(/at least 12/)
    expect(passwordProblem('twelve chars', 'twelve charz')).toMatch(/not the same/)
  })

  it('refuses a new password longer than bcrypt reads', () => {
    expect(passwordProblem('x'.repeat(72), 'x'.repeat(72))).toBeNull()
    expect(passwordProblem('x'.repeat(73), 'x'.repeat(73))).toMatch(/72 bytes/)
    // 25 three-byte characters are 75 bytes.
    expect(passwordProblem('€'.repeat(25), '€'.repeat(25))).toMatch(/72 bytes/)
    expect(passwordProblem('x'.repeat(201), 'x'.repeat(201))).toMatch(/at most 200/)
  })
})
