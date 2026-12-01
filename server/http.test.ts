import { describe, expect, it } from 'vitest'
import { MESSAGES, fail, json, type Reply } from './http'

/** A stand-in for the function's response: records what was set and sent. */
function reply(): Reply & { headers: Record<string, string>; body: string } {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: '',
    setHeader(name: string, value: string) {
      res.headers[name.toLowerCase()] = value
      return res
    },
    end(chunk?: string) {
      res.body = chunk ?? ''
      return res
    },
  }
  return res as unknown as Reply & { headers: Record<string, string>; body: string }
}

describe('json', () => {
  it('sends the status and the body as JSON, never cached or sniffed', () => {
    const res = reply()
    json(res, 201, { code: 'UMB-7KQ2XD' })
    expect(res.statusCode).toBe(201)
    expect(res.headers['content-type']).toBe('application/json; charset=utf-8')
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(JSON.parse(res.body)).toEqual({ code: 'UMB-7KQ2XD' })
  })
})

describe('fail', () => {
  it('sends one of the fixed messages', () => {
    const res = reply()
    fail(res, 429, MESSAGES.tooMany)
    expect(res.statusCode).toBe(429)
    expect(JSON.parse(res.body)).toEqual({ error: MESSAGES.tooMany })
  })

  it('never echoes internals or input: anything else becomes the generic message for its status', () => {
    const leaks = [
      'relation "public.reservations" does not exist',
      'error: duplicate key value violates unique constraint "orders_code_key"',
      'TypeError: Cannot read properties of undefined\n    at handler (api/orders.ts:12:5)',
      '<script>alert(1)</script>',
    ]
    for (const leak of leaks) {
      const res = reply()
      fail(res, 400, leak as never)
      expect(res.body).not.toContain(leak)
      expect(JSON.parse(res.body)).toEqual({ error: MESSAGES.badRequest })
    }
    const res = reply()
    fail(res, 500, new Error('connect ECONNREFUSED 10.0.0.5:5432') as never)
    expect(res.body).not.toMatch(/ECONNREFUSED|10\.0\.0\.5/)
  })

  it('always says only "something went wrong" for a server error', () => {
    const res = reply()
    fail(res, 503, MESSAGES.notFound)
    expect(res.statusCode).toBe(503)
    expect(JSON.parse(res.body)).toEqual({ error: MESSAGES.server })
  })

  it('picks the generic message by status', () => {
    const cases: [number, string][] = [
      [400, MESSAGES.badRequest],
      [401, MESSAGES.unauthorized],
      [404, MESSAGES.notFound],
      [405, MESSAGES.method],
      [413, MESSAGES.tooLarge],
      [422, MESSAGES.invalid],
      [429, MESSAGES.tooMany],
      [500, MESSAGES.server],
    ]
    for (const [status, message] of cases) {
      const res = reply()
      fail(res, status, 'not a fixed message' as never)
      expect(JSON.parse(res.body), String(status)).toEqual({ error: message })
    }
  })
})
