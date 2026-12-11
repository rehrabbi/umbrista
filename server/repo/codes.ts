import { newCode } from '../../shared/codes.js'
import type { Queryable } from '../ratelimit.js'

/** How many codes to try before giving up: with 30^6 codes a single clash is already rare. */
const TRIES = 5

/** A unique violation on a table's code column. */
function isCodeClash(error: unknown): boolean {
  const { code, constraint } = (error ?? {}) as { code?: string; constraint?: string }
  return code === '23505' && typeof constraint === 'string' && constraint.endsWith('_code_key')
}

/**
 * Inserts a record under a fresh code (`insert` gets the code), trying another code if that one is
 * already taken. Must run inside a transaction: each try is a savepoint, so a clash undoes only
 * that insert. Returns the code the record was stored under.
 */
export async function withNewCode(client: Queryable, insert: (code: string) => Promise<unknown>): Promise<string> {
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const code = newCode()
    await client.query('savepoint new_code')
    try {
      await insert(code)
    } catch (error) {
      await client.query('rollback to savepoint new_code')
      if (isCodeClash(error)) continue
      throw error
    }
    await client.query('release savepoint new_code')
    return code
  }
  throw new Error('Could not find a free code.')
}
