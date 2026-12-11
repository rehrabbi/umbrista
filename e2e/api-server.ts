import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { orders } from '../api/orders'
import { reservations } from '../api/reservations'
import { demo } from '../api/staff/demo'
import { list } from '../api/staff/list'
import { login } from '../api/staff/login'
import { logout } from '../api/staff/logout'
import { me } from '../api/staff/me'
import { update } from '../api/staff/update'
import { subscribers } from '../api/subscribers'
import { MESSAGES, fail } from '../server/http'
import { applyHeaders, loadConfig, siteHandler } from '../scripts/serve-with-headers.mjs'
import { API_PORT, E2E_NOW } from './forms-env'

/*
 * The forms' and the staff view's end-to-end server, for tests only (`vercel dev` is not used in
 * CI): the built site from dist/ and the functions from api/, on one origin, as Vercel serves them,
 * with vercel.json's headers and rewrites on every reply (scripts/serve-with-headers.mjs).
 *
 *   npx tsx e2e/api-server.ts
 *
 * It needs DATABASE_URL (the app's role, on a migrated database), DEMO_DATABASE_URL (the demo's
 * role, on the same database) and RATE_LIMIT_SECRET. The
 * functions run on the fixed clock in forms-env.ts. Nothing here is deployed: off Vercel, a client
 * can send any x-real-ip it likes, which the tests do on purpose to get a rate-limit key of their
 * own; nothing outside the tests may rely on it.
 */

const deps = { now: () => new Date(E2E_NOW) }
const FUNCTIONS: Record<string, (req: IncomingMessage, res: ServerResponse) => Promise<void>> = {
  '/api/reservations': reservations(deps),
  '/api/orders': orders(deps),
  '/api/subscribers': subscribers(deps),
  '/api/staff/login': login(deps),
  '/api/staff/logout': logout(deps),
  '/api/staff/demo': demo(deps),
  '/api/staff/me': me(deps),
  '/api/staff/list': list(deps),
  '/api/staff/update': update(deps),
}

const config = await loadConfig()
const serveSite = siteHandler(config)

const server = createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  const run = FUNCTIONS[pathname]
  // Every function is under /api/; the site's own pages get their headers in serveSite.
  if (pathname.startsWith('/api/')) applyHeaders(config, pathname, res)
  const answer = run ? run(req, res) : pathname.startsWith('/api/') ? Promise.resolve(fail(res, 404, MESSAGES.notFound)) : serveSite(req, res, pathname)
  answer.catch(() => {
    if (!res.headersSent) fail(res, 500, MESSAGES.server)
    else res.end()
  })
})

server.listen(API_PORT, () => {
  console.log(`Forms test server on http://localhost:${API_PORT}`)
})
