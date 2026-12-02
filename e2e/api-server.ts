import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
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
import { API_PORT, E2E_NOW } from './forms-env'

/*
 * The forms' and the staff view's end-to-end server, for tests only (`vercel dev` is not used in
 * CI): the built site from dist/ and the functions from api/, on one origin, as Vercel serves them.
 *
 *   npx tsx e2e/api-server.ts
 *
 * It needs DATABASE_URL (the app's role, on a migrated database), DEMO_DATABASE_URL (the demo's
 * role, on the same database) and RATE_LIMIT_SECRET. The
 * functions run on the fixed clock in forms-env.ts. Nothing here is deployed: off Vercel, a client
 * can send any x-real-ip it likes, which the tests do on purpose to get a rate-limit key of their
 * own; nothing outside the tests may rely on it.
 */

const DIST = resolve(fileURLToPath(new URL('../dist/', import.meta.url)))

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

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
}

/** The file under dist/ for a path, or null if it would leave dist/ or is not a file. */
async function fileFor(pathname: string): Promise<string | null> {
  try {
    const path = resolve(DIST, `.${decodeURIComponent(pathname)}`)
    if (!path.startsWith(`${DIST}${sep}`)) return null
    return (await stat(path)).isFile() ? path : null
  } catch {
    return null
  }
}

async function serveSite(pathname: string, res: ServerResponse): Promise<void> {
  // A path with no file extension is a page of the app: index.html serves every route.
  const file = (await fileFor(pathname)) ?? (extname(pathname) === '' ? await fileFor('/index.html') : null)
  if (!file) {
    res.statusCode = 404
    res.end('Not found')
    return
  }
  res.statusCode = 200
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
  createReadStream(file).pipe(res)
}

const server = createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  const run = FUNCTIONS[pathname]
  const answer = run ? run(req, res) : pathname.startsWith('/api/') ? Promise.resolve(fail(res, 404, MESSAGES.notFound)) : serveSite(pathname, res)
  answer.catch(() => {
    if (!res.headersSent) fail(res, 500, MESSAGES.server)
    else res.end()
  })
})

server.listen(API_PORT, () => {
  console.log(`Forms test server on http://localhost:${API_PORT}`)
})
