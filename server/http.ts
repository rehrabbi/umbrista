import type { ServerResponse } from 'node:http'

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
  notFound: 'Nothing here.',
  method: 'That is not allowed here.',
  tooLarge: 'That request is too large.',
  invalid: 'Some details need another look.',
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

/**
 * Sends `{ error }` with `status`. The message must be one of `MESSAGES`; the type says so, and at
 * run time anything else (an error's text, the input) is replaced by the generic message for the
 * status. A server error (5xx) always says only that something went wrong.
 */
export function fail(res: Reply, status: number, message: PublicMessage): void {
  const safe = status < 500 && typeof message === 'string' && FIXED.has(message) ? message : generic(status)
  json(res, status, { error: safe })
}
