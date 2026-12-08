import type pg from 'pg'
import type { z } from 'zod'
import { fieldErrors } from '../shared/schemas.js'
import { pool } from './db.js'
import { BodyError, MESSAGES, errorLabel, fail, json, readJson, sameOrigin, type ApiRequest, type Reply } from './http.js'
import { fingerprint, idempotencyKey, once, storedReply } from './idempotency.js'
import { hit, visitorKey } from './ratelimit.js'

/*
 * One visitor action (reserve, order, join the list) as a function: POST only, an Idempotency-Key
 * on every request, a JSON body checked by the shared schema, the café's rules, a per-visitor
 * rate limit, and the record made once per key. In this order:
 *
 *   405 not POST · 403 sent from another site's page · 400 no key, or a body that is not JSON ·
 *   413 too large · 422 the schema's field messages · the stored reply for a repeated key (422 if
 *   the details changed) · 422 the café's rules · 429 with Retry-After · 201 the new record's
 *   reply · 500 anything else, said generically.
 *
 * A repeat of a key is answered before the rate limit, so retrying after a lost reply never counts
 * against the visitor, and before the café's rules, so a reply already given stands as time passes.
 */

/** The rule check's answer: what to store, or a fixed message for each field it refuses. */
export type Checked<Ready> = { ok: true; value: Ready } | { ok: false; fields: Record<string, string> }

export interface ActionSpec<Input, Ready> {
  /** The endpoint's name: its rate-limit bucket and its idempotency scope. */
  scope: 'reservations' | 'orders' | 'subscribers'
  /** Requests a visitor may make in an hour (Global Constraints). */
  perHour: number
  schema: z.ZodType<Input>
  /** The café's rules for a request that passed the schema, at `now`. */
  check(input: Input, now: Date): Checked<Ready>
  /** Makes the record on `client`, inside the idempotency transaction. Returns the 201 reply's body. */
  create(client: pg.PoolClient, value: Ready): Promise<object>
}

/** What the function runs against; tests and the e2e server give their own. */
export interface ActionDeps {
  now?: () => Date
  pool?: () => Pick<pg.Pool, 'query' | 'connect'>
}

const HOUR = 3600

export function action<Input, Ready>(spec: ActionSpec<Input, Ready>, deps: ActionDeps = {}) {
  const now = deps.now ?? (() => new Date())
  const db = deps.pool ?? (() => pool('app'))

  return async function handler(req: ApiRequest, res: Reply): Promise<void> {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return fail(res, 405, MESSAGES.method)
    }
    // The same lock as every staff POST (server/staff.ts): a browser always sends Origin with a
    // cross-site POST, so another site's page cannot file a record in a visitor's name (audit L2).
    if (!sameOrigin(req.headers)) return fail(res, 403, MESSAGES.crossSite)
    const key = idempotencyKey(req.headers)
    if (!key) return fail(res, 400, MESSAGES.badRequest)

    let body: unknown
    try {
      body = await readJson(req)
    } catch (error) {
      const status = error instanceof BodyError ? error.status : 400
      return fail(res, status, status === 413 ? MESSAGES.tooLarge : MESSAGES.badRequest)
    }
    const parsed = spec.schema.safeParse(body)
    if (!parsed.success) return json(res, 422, { error: MESSAGES.invalid, fields: fieldErrors(parsed.error) })

    try {
      const database = db()
      const request = fingerprint(spec.scope, parsed.data)
      const earlier = await storedReply(database, spec.scope, key, request)
      if (earlier.kind === 'replay') return json(res, earlier.reply.status, earlier.reply.body)
      if (earlier.kind === 'mismatch') return fail(res, 422, MESSAGES.keyReused)

      const checked = spec.check(parsed.data, now())
      if (!checked.ok) return json(res, 422, { error: MESSAGES.invalid, fields: checked.fields })

      const limit = await hit(visitorKey(req), spec.scope, spec.perHour, HOUR, database)
      if (!limit.ok) {
        res.setHeader('Retry-After', String(limit.retryAfter))
        return fail(res, 429, MESSAGES.tooMany)
      }

      const result = await once(database, spec.scope, key, request, async (client) => ({
        status: 201,
        body: await spec.create(client, checked.value),
      }))
      if (result.kind === 'mismatch') return fail(res, 422, MESSAGES.keyReused)
      return json(res, result.reply.status, result.reply.body)
    } catch (error) {
      console.error(`POST /api/${spec.scope} failed: ${errorLabel(error)}`)
      return fail(res, 500, MESSAGES.server)
    }
  }
}
