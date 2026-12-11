import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, newKey, post } from './client'

const KEY = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

function reply(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('It did not fail.')
}

describe('post', () => {
  it('sends JSON with the Idempotency-Key and returns the reply', async () => {
    const fetch = vi.fn().mockResolvedValue(reply(201, { code: 'UMB-7KQ2XD' }))
    vi.stubGlobal('fetch', fetch)
    await expect(post<{ code: string }>('/api/reservations', { party: 2 }, KEY)).resolves.toEqual({ code: 'UMB-7KQ2XD' })
    const [path, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/reservations')
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"party":2}')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
    expect(new Headers(init.headers).get('Idempotency-Key')).toBe(KEY)
  })

  it('says what to do when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error = await failure(post('/api/orders', {}, KEY))
    expect(error.kind).toBe('network')
    expect(error.message).toMatch(/could not reach/i)
    expect(error.message).toMatch(/send (it )?again/i)
  })

  it('passes on the field messages of a 422', async () => {
    const body = { error: 'Some details need another look.', fields: { party: 'Tables seat up to 8.' } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(422, body)))
    const error = await failure(post('/api/reservations', {}, KEY))
    expect(error).toMatchObject({ kind: 'invalid', status: 422, fields: { party: 'Tables seat up to 8.' } })
    expect(error.message).toMatch(/marked/)
  })

  it('ignores field messages that are not plain text', async () => {
    const body = { error: 'Some details need another look.', fields: { party: { html: '<b>' }, name: 'Tell us a name to put it under.' } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(422, body)))
    const error = await failure(post('/api/reservations', {}, KEY))
    expect(error.fields).toEqual({ name: 'Tell us a name to put it under.' })
  })

  it('says how long to wait after a 429', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(429, { error: 'Too many tries for now.' }, { 'Retry-After': '1500' })))
    const error = await failure(post('/api/reservations', {}, KEY))
    expect(error).toMatchObject({ kind: 'busy', retryAfter: 1500 })
    expect(error.message).toMatch(/25 minutes/)
  })

  it('treats a 5xx, or a reply that is not JSON, as a failure on our side', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(500, { error: 'Something went wrong on our side.' })))
    expect((await failure(post('/api/orders', {}, KEY))).kind).toBe('server')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(200, '<!doctype html>')))
    expect((await failure(post('/api/orders', {}, KEY))).kind).toBe('server')
  })

  it('takes only a 201 as done, so nothing is cleared on any other success', async () => {
    for (const status of [200, 202, 204]) {
      const body = status === 204 ? null : JSON.stringify({ code: 'UMB-7KQ2XD' })
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status, headers: { 'Content-Type': 'application/json' } })))
      const error = await failure(post('/api/orders', {}, KEY))
      expect(error.kind, String(status)).toBe('server')
    }
  })

  it('shows a refusal in the server’s own fixed words', async () => {
    const words = 'Those details changed after they were first sent. Please send them again.'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(422, { error: words })))
    const error = await failure(post('/api/orders', {}, KEY))
    expect(error.message).toContain(words)
  })
})

describe('newKey', () => {
  it('makes a fresh UUID each time', () => {
    const one = newKey()
    expect(one).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(newKey()).not.toBe(one)
  })
})
