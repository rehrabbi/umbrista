import { Readable } from 'node:stream'
import type { ApiRequest, Reply } from './http.js'

/*
 * Calling a function in a test: a request as Node delivers it (headers and a body stream) and a
 * response that records what was sent.
 */

export interface Sent {
  status: number
  headers: Record<string, string>
  body: unknown
}

export interface CallOptions {
  method?: string
  /** The Idempotency-Key; null sends none. */
  key?: string | null
  /** Vercel's x-real-ip, set on purpose (tests only: nothing off Vercel may trust it). */
  ip?: string
  /** The path and query string. */
  url?: string
  headers?: Record<string, string>
}

/** Calls `handler` with `body` as JSON, and returns what it sent. */
export async function call(
  handler: (req: ApiRequest, res: Reply) => Promise<void>,
  body: unknown,
  { method = 'POST', key = crypto.randomUUID(), ip = '203.0.113.7', url = '/', headers = {} }: CallOptions = {},
): Promise<Sent> {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  const req: ApiRequest = Object.assign(Readable.from([Buffer.from(text)]), {
    method,
    url,
    headers: {
      'content-type': 'application/json',
      'x-real-ip': ip,
      ...(key === null ? {} : { 'idempotency-key': key }),
      ...headers,
    },
    socket: { remoteAddress: '127.0.0.1' },
  })
  const sent: Sent = { status: 0, headers: {}, body: undefined }
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string | number | readonly string[]) {
      sent.headers[name.toLowerCase()] = String(value)
      return res
    },
    end(chunk?: string) {
      sent.status = res.statusCode
      sent.body = chunk ? JSON.parse(chunk) : undefined
      return res
    },
  }
  await handler(req, res as unknown as Reply)
  return sent
}
