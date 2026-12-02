import bcrypt from 'bcryptjs'
import { MAX_PASSWORD } from '../shared/staff.js'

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

/** The shortest password a new staff account may have (scripts/create-staff.ts). */
export const MIN_PASSWORD = 12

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

/** What is wrong with a new staff password typed twice, in words for the owner, or null if it will do. */
export function passwordProblem(password: string, again: string): string | null {
  if (password !== again) return 'The two passwords are not the same.'
  if (password.length < MIN_PASSWORD) return `A password of at least ${MIN_PASSWORD} characters, please.`
  if (password.length > MAX_PASSWORD) return `A password of at most ${MAX_PASSWORD} characters, please.`
  // bcrypt reads only the first 72 bytes: anything after them would not count, so it is refused.
  if (bcrypt.truncates(password)) return 'That password is longer than bcrypt reads (72 bytes). Please use a shorter one.'
  return null
}
