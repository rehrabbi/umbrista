import { createHmac } from 'node:crypto'
import type { IncomingHttpHeaders } from 'node:http'
import { isIP } from 'node:net'
import type pg from 'pg'
import { pool } from './db.js'

/*
 * Per-visitor rate limits (ruling R1, and the privacy notice).
 *
 * A visitor is their network address: the IPv4 address, or the /64 an IPv6 address belongs to
 * (one household or phone usually holds a whole /64). The address itself is never stored. What
 * is stored is an HMAC-SHA-256 of it under RATE_LIMIT_SECRET, a secret kept only in the server's
 * environment, so the table cannot be read back into addresses without that secret. Without the
 * secret nothing is counted or stored at all: visitorKey throws, and the function answers with a
 * generic 500.
 *
 * Staff sign-in is also counted per account (security audit L3): accountKey is an HMAC of the
 * email address under the same secret, so the address is never stored either.
 *
 * Rows are deleted 24 hours after their window started: each hit sweeps a few expired rows, and
 * the nightly job (plan Task 16) sweeps the rest.
 */

/** The secret is missing or too short to be one. The function should reply with a generic 500. */
export class RateLimitUnavailable extends Error {
  constructor() {
    super('RATE_LIMIT_SECRET is not set, or is shorter than 32 characters.')
    this.name = 'RateLimitUnavailable'
  }
}

const MIN_SECRET = 32

/** Every visitor without a readable address shares this one key. */
const UNKNOWN = 'unknown'

/** The part of a request visitorKey reads; Vercel's request and Node's both have it. */
export interface VisitorRequest {
  headers: IncomingHttpHeaders
  socket?: { remoteAddress?: string | undefined } | undefined
}

/** The 16-bit groups in one side of an IPv6 address (either side of its `::`). */
function groupsOf(part: string): number[] {
  if (part === '') return []
  return part.split(':').flatMap((group) => {
    if (!group.includes('.')) return [Number.parseInt(group, 16)]
    // An IPv4 address written in the last 32 bits: two groups.
    const [a = 0, b = 0, c = 0, d = 0] = group.split('.').map(Number)
    return [(a << 8) | b, (c << 8) | d]
  })
}

/** The groups of an IPv6 address (already checked by isIP), all eight of them. */
function ipv6Groups(address: string): number[] {
  const [head = '', tail] = address.split('::')
  if (tail === undefined) return groupsOf(head)
  const before = groupsOf(head)
  const after = groupsOf(tail)
  return [...before, ...Array<number>(8 - before.length - after.length).fill(0), ...after]
}

/** The visitor's network: the IPv4 address, the IPv6 /64, or `unknown`. */
function network(raw: string | undefined): string {
  if (!raw) return UNKNOWN
  let address = raw.trim()
  if (address.startsWith('[') && address.endsWith(']')) address = address.slice(1, -1)
  address = address.replace(/%.*$/, '')
  const version = isIP(address)
  if (version === 4) return address
  if (version !== 6) return UNKNOWN
  const groups = ipv6Groups(address)
  // An IPv4-mapped address (::ffff:a.b.c.d, however it is spelled) is that IPv4 address.
  const [g0, g1, g2, g3, g4, g5, g6 = 0, g7 = 0] = groups
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    return `${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`
  }
  const prefix = groups
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(':')
  return `${prefix}::/64`
}

/** RATE_LIMIT_SECRET, or RateLimitUnavailable when it is missing or too short. */
function secret(): string {
  const value = process.env.RATE_LIMIT_SECRET
  if (!value || value.length < MIN_SECRET) throw new RateLimitUnavailable()
  return value
}

/**
 * The rate-limit key for a request: an HMAC-SHA-256, in hex, of the visitor's network address.
 * Reads Vercel's `x-real-ip` (set by Vercel's edge, not by the visitor), or the socket's address
 * when there is no such header (local runs and tests). Throws RateLimitUnavailable without a secret.
 */
export function visitorKey(req: VisitorRequest): string {
  const key = secret()
  // The code must sit directly behind Vercel's edge, which replaces any `x-real-ip` the client
  // sends. Behind another proxy (Cloudflare, say) every visitor could share one key, or a client's
  // own value could get through, and every limit would fail.
  const header = req.headers['x-real-ip']
  const address = (Array.isArray(header) ? header[0] : header) || req.socket?.remoteAddress
  return createHmac('sha256', key).update(`umbrista:rate-limit:${network(address)}`).digest('hex')
}

/**
 * The rate-limit key for a staff account: an HMAC-SHA-256, in hex, of the email address, trimmed
 * and lower-cased, so every spelling of one address shares a key. Its input carries an `account:`
 * prefix, which no network address ever starts with, so it can never equal a visitorKey. Throws
 * RateLimitUnavailable without a secret.
 */
export function accountKey(email: string): string {
  return createHmac('sha256', secret()).update(`umbrista:rate-limit:account:${email.trim().toLowerCase()}`).digest('hex')
}

/** What hit needs from a pool or client. */
export type Queryable = Pick<pg.Pool, 'query'>

const KEY = /^[0-9a-f]{64}$/
const BUCKET = /^[a-z][a-z0-9-]{0,39}$/
/** Rows are kept 24 hours, so no window may be longer. */
const MAX_WINDOW = 86_400
/** How many expired rows one hit deletes at most, so the sweep stays cheap. */
const SWEEP = 100

/**
 * Counts one call for `key` in `bucket` and says whether it is allowed: at most `limit` calls in
 * a fixed window of `windowSec` seconds. One atomic upsert, so concurrent calls are counted
 * exactly. When refused, `retryAfter` is the whole seconds until the window ends (for the
 * Retry-After header); when allowed, it is 0.
 */
export async function hit(
  key: string,
  bucket: string,
  limit: number,
  windowSec: number,
  db: Queryable = pool('app'),
): Promise<{ ok: boolean; retryAfter: number }> {
  if (!KEY.test(key)) throw new TypeError('A rate-limit key must be a visitorKey hash.')
  if (!BUCKET.test(bucket)) throw new RangeError('A bucket is a short lowercase name.')
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('A limit is a whole number of at least 1.')
  if (!Number.isInteger(windowSec) || windowSec < 1 || windowSec > MAX_WINDOW) {
    throw new RangeError('A window is a whole number of seconds, from 1 to 86400.')
  }

  const { rows } = await db.query<{ count: number; retry_after: number }>(
    `insert into public.rate_limits as r (key, bucket, window_start, count)
     values ($1, $2, now(), 1)
     on conflict (key, bucket) do update set
       window_start = case when r.window_start <= now() - make_interval(secs => $3) then now() else r.window_start end,
       count = case when r.window_start <= now() - make_interval(secs => $3) then 1 else r.count + 1 end
     returning count,
       -- now() is each transaction's start, so a caller that began just before another opened the
       -- window can see that window start a moment in its future; the wait never exceeds the window.
       least($4::int, greatest(1, ceil(extract(epoch from (window_start + make_interval(secs => $3) - now())))))::int as retry_after`,
    [key, bucket, windowSec, windowSec],
  )

  // The age is checked again where the rows are deleted: a row picked as old may have been hit
  // and given a new window by the time it is deleted. A sweep that fails (a lock timeout, a
  // dropped connection) is left to the next hit and the nightly job; the call is already counted,
  // so its answer stands.
  try {
    await db.query(
      `delete from public.rate_limits
       where window_start < now() - interval '24 hours'
         and (key, bucket) in (
           select key, bucket from public.rate_limits
           where window_start < now() - interval '24 hours'
           limit ${SWEEP}
         )`,
    )
  } catch {
    // Ignored on purpose; see above.
  }

  const row = rows[0]
  if (!row) throw new Error('The rate-limit upsert returned no row.')
  const ok = row.count <= limit
  return { ok, retryAfter: ok ? 0 : Math.max(1, row.retry_after) }
}
