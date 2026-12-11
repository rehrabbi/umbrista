import { Readable } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { BodyError, MAX_BODY, MESSAGES, fail, json, noContent, readJson, sameOrigin, type ApiRequest, type Reply } from './http.js'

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

/** A request as Node delivers it: headers, and the body as a stream. */
function request(body: string | Buffer[], headers: Record<string, string> = { 'content-type': 'application/json' }): ApiRequest {
  const chunks = typeof body === 'string' ? [Buffer.from(body)] : body
  return Object.assign(Readable.from(chunks), { method: 'POST', headers })
}

/** A request as Vercel delivers it: the body already read, and here no Content-Length. */
function vercel(body: unknown, headers: Record<string, string> = { 'content-type': 'application/json' }): ApiRequest {
  return Object.assign(request(''), { body, headers })
}

async function refusal(read: Promise<unknown>): Promise<number | undefined> {
  try {
    await read
    return undefined
  } catch (error) {
    return error instanceof BodyError ? error.status : -1
  }
}

describe('readJson', () => {
  it('reads a JSON body from the stream', async () => {
    await expect(readJson(request('{"email":"ines@example.com"}'))).resolves.toEqual({ email: 'ines@example.com' })
    await expect(readJson(request([Buffer.from('{"a":'), Buffer.from('1}')]))).resolves.toEqual({ a: 1 })
    const charset = { 'content-type': 'application/json; charset=utf-8' }
    await expect(readJson(request('{"a":1}', charset))).resolves.toEqual({ a: 1 })
  })

  it('refuses a body that is not JSON, or not sent as JSON', async () => {
    expect(await refusal(readJson(request('{"a":')))).toBe(400)
    expect(await refusal(readJson(request('')))).toBe(400)
    expect(await refusal(readJson(request('{"a":1}', { 'content-type': 'text/plain' })))).toBe(400)
    expect(await refusal(readJson(request('a=1', { 'content-type': 'application/x-www-form-urlencoded' })))).toBe(400)
    expect(await refusal(readJson(request('{"a":1}', {})))).toBe(400)
  })

  it('refuses a body over the limit, by its length or as it streams', async () => {
    const big = JSON.stringify({ name: 'x'.repeat(MAX_BODY) })
    expect(await refusal(readJson(request(big)))).toBe(413)
    const declared = { 'content-type': 'application/json', 'content-length': String(MAX_BODY + 1) }
    expect(await refusal(readJson(request('{}', declared)))).toBe(413)
  })

  it('uses a body the platform has already parsed', async () => {
    const parsed = Object.assign(request(''), { body: { email: 'ines@example.com' } })
    await expect(readJson(parsed)).resolves.toEqual({ email: 'ines@example.com' })
    const failing = Object.defineProperty(request(''), 'body', {
      get() {
        throw new SyntaxError('Invalid JSON')
      },
    })
    expect(await refusal(readJson(failing))).toBe(400)
  })

  it('measures a body the platform handed over without a Content-Length (audit L7)', async () => {
    // Just over the limit once serialised: {"name":"…"} is 11 bytes around the name.
    const over = { name: 'x'.repeat(MAX_BODY - 10) }
    expect(Buffer.byteLength(JSON.stringify(over))).toBe(MAX_BODY + 1)
    const atLimit = { name: 'x'.repeat(MAX_BODY - 11) }

    expect(await refusal(readJson(vercel(over)))).toBe(413)
    expect(await refusal(readJson(vercel(JSON.stringify(over))))).toBe(413)
    expect(await refusal(readJson(vercel(Buffer.from(JSON.stringify(over)))))).toBe(413)
    for (const length of ['many', '-1', '', ' ', '1.5']) {
      const unreadable = { 'content-type': 'application/json', 'content-length': length }
      expect(await refusal(readJson(vercel(over, unreadable))), `Content-Length: '${length}'`).toBe(413)
    }

    await expect(readJson(vercel(atLimit))).resolves.toEqual(atLimit)
    await expect(readJson(vercel({ email: 'ines@example.com' }))).resolves.toEqual({ email: 'ines@example.com' })
    await expect(readJson(vercel('{"a":1}'))).resolves.toEqual({ a: 1 })
    await expect(readJson(vercel(Buffer.from('{"a":1}')))).resolves.toEqual({ a: 1 })
  })

  it('counts a string body in bytes, not characters', async () => {
    // 'é' is two bytes in UTF-8: half as many characters as the limit, but over it in bytes.
    const body = JSON.stringify({ name: 'é'.repeat(MAX_BODY / 2) })
    expect(body.length).toBeLessThan(MAX_BODY)
    expect(await refusal(readJson(vercel(body)))).toBe(413)
  })
})

describe('noContent', () => {
  it('sends 204 with no body, never cached or sniffed', () => {
    const res = reply()
    noContent(res)
    expect(res.statusCode).toBe(204)
    expect(res.headers['cache-control']).toBe('no-store')
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.body).toBe('')
  })
})

describe('sameOrigin', () => {
  it('accepts a request with no Origin header, or one from its own host', () => {
    expect(sameOrigin({ host: 'umbrista.example' })).toBe(true)
    expect(sameOrigin({ host: 'umbrista.example', origin: 'https://umbrista.example' })).toBe(true)
    expect(sameOrigin({ host: 'localhost:4174', origin: 'http://localhost:4174' })).toBe(true)
    expect(sameOrigin({ host: 'Umbrista.Example', origin: 'https://umbrista.example' })).toBe(true)
  })

  it('refuses an Origin from any other host or port, or one that is not a URL', () => {
    expect(sameOrigin({ host: 'umbrista.example', origin: 'https://evil.example' })).toBe(false)
    expect(sameOrigin({ host: 'umbrista.example', origin: 'https://umbrista.example.evil.example' })).toBe(false)
    expect(sameOrigin({ host: 'localhost:4174', origin: 'http://localhost:4173' })).toBe(false)
    expect(sameOrigin({ host: 'umbrista.example', origin: 'null' })).toBe(false)
    expect(sameOrigin({ origin: 'https://umbrista.example' })).toBe(false)
  })

  it('answers a refused request with its own fixed message', () => {
    const res = reply()
    fail(res, 403, MESSAGES.crossSite)
    expect(JSON.parse(res.body)).toEqual({ error: MESSAGES.crossSite })
  })
})
