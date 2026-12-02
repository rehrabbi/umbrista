import bcrypt from 'bcryptjs'

/*
 * Staff passwords: bcrypt, at cost 12. Only the hash is stored (public.staff.password_hash); the
 * password itself is never stored, logged or sent back.
 *
 * Sign-in runs exactly one bcrypt compare whether or not the email belongs to a staff member: for
 * an unknown email it compares against DUMMY_HASH, at the same cost, so the time a reply takes
 * does not say which emails have accounts.
 */

/** bcrypt's cost (2^12 rounds): a quarter of a second or so on a server, every sign-in. */
export const COST = 12

const MIN_COST = 4
const MAX_COST = 15

/**
 * A bcrypt hash at COST that no password matches: its salt and digest were written by hand, not
 * made by hashing anything, so no password is known to give this digest. It exists only to be
 * compared against, so an unknown email costs the same work as a known one.
 */
export const DUMMY_HASH = '$2b$12$Umbr1staDummyHashSa1txNoPasswordMatchesThisDigest0000'

/** The bcrypt hash of `password`, with a fresh salt. `cost` is for tests; production uses COST. */
export async function hashPassword(password: string, cost: number = COST): Promise<string> {
  if (!Number.isInteger(cost) || cost < MIN_COST || cost > MAX_COST) {
    throw new RangeError(`A bcrypt cost is a whole number from ${MIN_COST} to ${MAX_COST}.`)
  }
  return bcrypt.hash(password, cost)
}

/** Whether `password` is the one `hash` was made from. A hash that is not a bcrypt hash matches nothing. */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash)
  } catch {
    return false
  }
}
