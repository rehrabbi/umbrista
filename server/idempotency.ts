import { createHmac } from 'node:crypto'
import type { IncomingHttpHeaders } from 'node:http'
import type pg from 'pg'
import { RateLimitUnavailable, type Queryable } from './ratelimit.js'

/*
 * Idempotency keys (Review Focus 4): a form sends a random UUID with each request, and sends the
 * same one again if it retries. The first request's reply is stored under the key, in the same
 * transaction as the record it made, so a repeat gets that reply and never makes a second record,
 * even when both arrive at once. A key is bound to its endpoint (the scope) and to the request it
 * first came with: the same key with other details is refused, never answered with someone
 * else's code.
 *
 * What is kept: the key, an HMAC-SHA-256 of the checked request under the server's secret (never
 * the request itself), and the reply. Rows are deleted after 24 hours.
 */

/** The header a form sends its key in, as Node names it. */
export const KEY_HEADER = 'idempotency-key'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MIN_SECRET = 32
/** How many expired keys one claim deletes at most, so the sweep stays cheap. */
const SWEEP = 100

/** The request's Idempotency-Key, lowercased, or null if it is missing, repeated or not a UUID. */
export function idempotencyKey(headers: IncomingHttpHeaders): string | null {
  const value = headers[KEY_HEADER]
  if (typeof value !== 'string' || !UUID.test(value)) return null
  return value.toLowerCase()
}

/**
 * An HMAC-SHA-256, in hex, of a checked request for an endpoint, under RATE_LIMIT_SECRET. The
 * request is the schema's output, whose keys always come in the schema's order. Throws
 * RateLimitUnavailable without the secret.
 */
export function fingerprint(scope: string, request: unknown): string {
  const secret = process.env.RATE_LIMIT_SECRET
  if (!secret || secret.length < MIN_SECRET) throw new RateLimitUnavailable()
  return createHmac('sha256', secret).update(`umbrista:idempotency:${scope}:${JSON.stringify(request)}`).digest('hex')
}

export interface Reply {
  status: number
  body: unknown
}

export type Earlier = { kind: 'none' } | { kind: 'replay'; reply: Reply } | { kind: 'mismatch' }

interface Row {
  request: string
  status: number | null
  body: unknown
}

function compare(row: Row | undefined, request: string): Earlier {
  if (!row) return { kind: 'none' }
  if (row.request !== request) return { kind: 'mismatch' }
  // A row is claimed and answered in one transaction, so a committed row always has its reply.
  if (row.status === null) throw new Error('An idempotency key was stored without its reply.')
  return { kind: 'replay', reply: { status: row.status, body: row.body } }
}

async function read(db: Queryable, scope: string, key: string): Promise<Row | undefined> {
  const { rows } = await db.query<Row>(
    'select request, status, body from public.idempotency_keys where scope = $1 and key = $2',
    [scope, key],
  )
  return rows[0]
}

/** The reply already stored under `key` for this request, if there is one. */
export async function storedReply(db: Queryable, scope: string, key: string, request: string): Promise<Earlier> {
  return compare(await read(db, scope, key), request)
}

/**
 * Runs `work` once for `key`: claims the key, runs the work on the same connection and stores its
 * reply, all in one transaction. A call that finds the key already claimed waits for that
 * transaction to finish and returns its stored reply (or `mismatch` for another request). If the
 * work throws, nothing is kept and the key is free again.
 */
export async function once(
  pool: Pick<pg.Pool, 'connect'>,
  scope: string,
  key: string,
  request: string,
  work: (client: pg.PoolClient) => Promise<Reply>,
): Promise<{ kind: 'created'; reply: Reply } | Exclude<Earlier, { kind: 'none' }>> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    let claimed: boolean
    try {
      // A concurrent claim of the same key waits here until the first transaction ends, then
      // finds the key taken (it committed) or claims it (it rolled back).
      const result = await client.query(
        `insert into public.idempotency_keys (scope, key, request) values ($1, $2, $3)
         on conflict (scope, key) do nothing`,
        [scope, key, request],
      )
      claimed = result.rowCount === 1
      if (claimed) {
        const reply = await work(client)
        await client.query('update public.idempotency_keys set status = $3, body = $4::jsonb where scope = $1 and key = $2', [
          scope,
          key,
          reply.status,
          JSON.stringify(reply.body),
        ])
        await client.query('commit')
        await sweep(client)
        return { kind: 'created', reply }
      }
      await client.query('rollback')
    } catch (error) {
      await client.query('rollback').catch(() => {})
      throw error
    }
    const earlier = compare(await read(client, scope, key), request)
    if (earlier.kind === 'none') throw new Error('An idempotency key was taken but cannot be read.')
    return earlier
  } finally {
    client.release()
  }
}

/** Deletes up to SWEEP keys older than 24 hours. A failed sweep is left to the next one. */
async function sweep(db: Queryable): Promise<void> {
  try {
    await db.query(
      `delete from public.idempotency_keys
       where created_at < now() - interval '24 hours'
         and (scope, key) in (
           select scope, key from public.idempotency_keys
           where created_at < now() - interval '24 hours'
           limit ${SWEEP}
         )`,
    )
  } catch {
    // Ignored on purpose: the reply is already stored and committed.
  }
}
