/*
 * The forms' one way to the café's functions: a POST of JSON with an Idempotency-Key. The key is
 * the form's to keep: it sends the same key again when it retries the same details, so a request
 * that got through before the reply was lost is answered, not repeated (Review Focus 4).
 *
 * A failure is an ApiError whose message tells the visitor what happened and what to do, in words
 * fit for an error toast. The form keeps everything they typed.
 */

export type ApiErrorKind = 'network' | 'invalid' | 'busy' | 'server' | 'refused'

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly status = 0,
    /** Field messages from a 422, by field name. */
    readonly fields: Record<string, string> = {},
    /** Seconds to wait, from a 429's Retry-After. */
    readonly retryAfter = 0,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const KEPT = 'Your details are still here.'

function waitFor(seconds: number): string {
  const minutes = Math.ceil(seconds / 60)
  if (minutes <= 1) return 'about a minute'
  return `about ${minutes} minutes`
}

/** A reply's `error`, if it is a short plain sentence (the server only sends fixed ones). */
function said(data: unknown): string | null {
  const error = (data as { error?: unknown } | null)?.error
  return typeof error === 'string' && error.length > 0 && error.length <= 200 ? error : null
}

/** A 422's field messages, keeping only plain strings. */
function fieldsOf(data: unknown): Record<string, string> {
  const fields = (data as { fields?: unknown } | null)?.fields
  if (typeof fields !== 'object' || fields === null) return {}
  return Object.fromEntries(
    Object.entries(fields).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length <= 200),
  )
}

/** A fresh Idempotency-Key: a random UUID. */
export function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // Outside a secure context randomUUID is missing; build a version 4 UUID from random bytes.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** POSTs `body` as JSON to `path` with `key` as its Idempotency-Key. Returns a 201's reply; throws an ApiError otherwise. */
export async function post<T>(path: string, body: unknown, key: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError('network', `We could not reach the café. ${KEPT} Check your connection and send it again.`)
  }

  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    // Not JSON: treated below as a failure on our side.
  }

  // Every action answers 201 when it is done. Anything else, a 200 included, is not taken as done,
  // so a form never clears (the order's cart least of all) on a reply it did not expect.
  if (response.status === 201 && data !== null && typeof data === 'object') return data as T

  const { status } = response
  if (status === 429) {
    const retryAfter = Number(response.headers.get('Retry-After')) || 0
    const wait = retryAfter > 0 ? waitFor(retryAfter) : 'a little while'
    throw new ApiError('busy', `Too many tries for now. ${KEPT} Please wait ${wait} and send it again.`, status, {}, retryAfter)
  }
  if (status === 422) {
    const fields = fieldsOf(data)
    const message = Object.keys(fields).length > 0 ? 'Some details need another look: see the marked fields.' : (said(data) ?? 'Some details need another look.')
    throw new ApiError('invalid', `${message} ${KEPT}`, status, fields)
  }
  if (status >= 400 && status < 500) {
    throw new ApiError('refused', `${said(data) ?? 'That request could not be read.'} ${KEPT}`, status)
  }
  throw new ApiError('server', `Something went wrong on our side. ${KEPT} Please send it again in a moment.`, status)
}
