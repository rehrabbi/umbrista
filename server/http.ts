import type { IncomingHttpHeaders, ServerResponse } from 'node:http'

/*
 * Replies from the functions. Every reply is JSON, never cached, never sniffed. An error says only
 * one of a few fixed sentences: never a database message, a stack trace, a file path or anything the
 * visitor sent, so nothing about the inside of the server reaches the page.
 */

/** The part of a response the helpers use; Vercel's response and Node's both have it. */
export type Reply = Pick<ServerResponse, 'statusCode' | 'setHeader' | 'end'>

/** Every message an error reply may carry. */
export const MESSAGES = {
  badRequest: 'That request could not be read.',
  unauthorized: 'Please sign in first.',
  signIn: 'That email and password do not match.',
  crossSite: 'That request came from another site.',
  notFound: 'Nothing here.',
  method: 'That is not allowed here.',
  tooLarge: 'That request is too large.',
  invalid: 'Some details need another look.',
  keyReused: 'Those details changed after they were first sent. Please send them again.',
  tooMany: 'Too many tries for now. Please wait a little and try again.',
  server: 'Something went wrong on our side. Please try again in a moment.',
} as const

export type PublicMessage = (typeof MESSAGES)[keyof typeof MESSAGES]

const FIXED: ReadonlySet<string> = new Set(Object.values(MESSAGES))

/** The message an error status gets when the caller's is not one of the fixed ones. */
function generic(status: number): PublicMessage {
  if (status >= 500) return MESSAGES.server
  switch (status) {
    case 401:
      return MESSAGES.unauthorized
    case 403:
      return MESSAGES.crossSite
    case 404:
      return MESSAGES.notFound
    case 405:
      return MESSAGES.method
    case 413:
      return MESSAGES.tooLarge
    case 422:
      return MESSAGES.invalid
    case 429:
      return MESSAGES.tooMany
    default:
      return MESSAGES.badRequest
  }
}

/** Sends `body` as JSON with `status`. */
export function json(res: Reply, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(body))
}

/** Sends 204 No Content: done, nothing to say. */
export function noContent(res: Reply): void {
  res.statusCode = 204
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end()
}

/**
 * Sends `{ error }` with `status`. The message must be one of `MESSAGES`; the type says so, and at
 * run time anything else (an error's text, the input) is replaced by the generic message for the
 * status. A server error (5xx) always says only that something went wrong.
 */
export function fail(res: Reply, status: number, message: PublicMessage): void {
  const safe = status < 500 && typeof message === 'string' && FIXED.has(message) ? message : generic(status)
  json(res, status, { error: safe })
}

/**
 * The part of a request the functions read. Node's request and Vercel's both have it; Vercel's may
 * also carry the body already parsed, as `body`.
 */
export interface ApiRequest extends AsyncIterable<Buffer | string> {
  method?: string | undefined
  /** The path and query string, as Node and Vercel both give it. */
  url?: string | undefined
  headers: IncomingHttpHeaders
  socket?: { remoteAddress?: string | undefined } | undefined
  body?: unknown
}

/** The most a form's request may be, in bytes. The largest order is far smaller. */
export const MAX_BODY = 16_384

/** The body could not be used: 400 (not JSON) or 413 (too large). */
export class BodyError extends Error {
  constructor(readonly status: 400 | 413) {
    super(status === 413 ? 'The request body is too large.' : 'The request body is not JSON.')
    this.name = 'BodyError'
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new BodyError(400)
  }
}

/**
 * The request's JSON body. It must be sent as `application/json`, which a plain cross-site form
 * cannot do, and be at most MAX_BODY bytes. Throws BodyError otherwise.
 */
export async function readJson(req: ApiRequest, limit: number = MAX_BODY): Promise<unknown> {
  const type = String(req.headers['content-type'] ?? '')
  if (!/^application\/json\s*(;|$)/i.test(type)) throw new BodyError(400)
  if (Number(req.headers['content-length']) > limit) throw new BodyError(413)

  if ('body' in req) {
    // Vercel reads and parses the body before the function runs; its parser throws on bad JSON.
    let body: unknown
    try {
      body = req.body
    } catch {
      throw new BodyError(400)
    }
    // Without a Content-Length that is a whole number of bytes (a chunked request, or one that is
    // empty, negative or not a number), the check above proves nothing and Vercel hands over up
    // to its own platform limit, so what it handed over is measured instead (security audit L7).
    const declared = Number(req.headers['content-length'])
    const measure = !(Number.isInteger(declared) && declared >= 0 && req.headers['content-length']?.trim() !== '')
    const cap = (bytes: number) => {
      if (measure && bytes > limit) throw new BodyError(413)
    }
    if (typeof body === 'string') {
      cap(Buffer.byteLength(body))
      return parse(body)
    }
    if (Buffer.isBuffer(body)) {
      cap(body.length)
      return parse(body.toString('utf8'))
    }
    if (body !== undefined) {
      cap(Buffer.byteLength(JSON.stringify(body) ?? ''))
      return body
    }
  }

  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const bytes = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
    size += bytes.length
    if (size > limit) throw new BodyError(413)
    chunks.push(bytes)
  }
  return parse(Buffer.concat(chunks).toString('utf8'))
}

/**
 * Whether a request may change something here: it has no Origin header (not sent by a browser, or
 * a same-origin GET), or its Origin is this request's own host. A browser always sends Origin with
 * a cross-site POST, so a page on another site cannot act with a staff member's cookie, whatever
 * SameSite does. The host is compared as the request names it (on Vercel, the site's own domain).
 */
export function sameOrigin(headers: IncomingHttpHeaders): boolean {
  const { origin, host } = headers
  if (origin === undefined) return true
  if (typeof origin !== 'string' || typeof host !== 'string' || host === '') return false
  try {
    return new URL(origin).host === host.toLowerCase()
  } catch {
    return false
  }
}

/** What a failure is, for the function's own log: its kind and code, never its message or the request. */
export function errorLabel(error: unknown): string {
  if (!(error instanceof Error)) return typeof error
  const code = (error as { code?: unknown }).code
  return typeof code === 'string' ? `${error.name} ${code}` : error.name
}
