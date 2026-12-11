import { readdir } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { MESSAGES, type ApiRequest, type Reply } from '../server/http.js'
import { call } from '../server/test-http.js'

/*
 * Every function answers only its own method: anything else is 405 with an Allow header naming
 * that method, before a body is read or the database is asked anything. Run against each file's
 * default export, the handler Vercel deploys. A function added to api/ without a line here fails.
 */

/** The one method each function takes, by its file under api/. */
const METHODS: Record<string, 'GET' | 'POST'> = {
  'cron/nightly.ts': 'GET',
  'orders.ts': 'POST',
  'reservations.ts': 'POST',
  'subscribers.ts': 'POST',
  'staff/demo.ts': 'POST',
  'staff/list.ts': 'GET',
  'staff/login.ts': 'POST',
  'staff/logout.ts': 'POST',
  'staff/me.ts': 'GET',
  'staff/update.ts': 'POST',
}

const EVERY_METHOD = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']

const functions = (await readdir(import.meta.dirname, { recursive: true }))
  .map((file) => file.split('\\').join('/'))
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
  .toSorted()

describe('the functions’ methods', () => {
  it('has a method for every function in api/, and no other', () => {
    expect(functions).toEqual(Object.keys(METHODS).toSorted())
  })

  for (const file of functions) {
    const allowed = METHODS[file]
    for (const method of EVERY_METHOD.filter((each) => each !== allowed)) {
      it(`api/${file} answers ${method} with 405 and Allow: ${allowed}`, async () => {
        const handler = ((await import(/* @vite-ignore */ new URL(file, import.meta.url).href)) as { default: (req: ApiRequest, res: Reply) => Promise<void> }).default
        const sent = await call(handler, {}, { method, url: `/api/${file.replace(/\.ts$/, '')}` })
        expect(sent).toMatchObject({ status: 405, headers: { allow: allowed }, body: { error: MESSAGES.method } })
      })
    }
  }
})
