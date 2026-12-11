/*
 * Serves the built site (dist/) the way Vercel will: with the headers and rewrites read from
 * vercel.json, so the end-to-end tests and the Lighthouse budget run under the real Content
 * Security Policy. vercel.json is the one source of truth; nothing here repeats its values.
 *
 *   npm run build && node scripts/serve-with-headers.mjs [--port 4173]
 *
 * As on Vercel, a file in dist/ is served first; a path that is not a file goes through the
 * rewrites (every page of the app is spa.html, `/` is index.html); every matching header rule is
 * sent, a later rule's value for the same header winning. Text is compressed (brotli or gzip, as
 * the browser asks) and files can be fetched in byte ranges (the video loops), as on Vercel.
 * e2e/api-server.ts uses the same handler, with the api/ functions mounted beside it.
 *
 * vercel.json's source patterns are read as literal paths with parenthesised groups of regular
 * expression, the only form the file uses; anything else (`:name` parameters, `has` conditions)
 * is refused rather than guessed at. For tests only: nothing here is deployed.
 */

import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const ROOT = resolve(import.meta.dirname, '..')

/** The built site. */
export const DIST = join(ROOT, 'dist')

/** The content type of each kind of file the site serves. */
export const TYPES = {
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
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
}

/** The kinds of file worth compressing; images, fonts and video already are. */
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg', '.txt', '.wasm'])

/**
 * A vercel.json `source` as an anchored, case-sensitive regular expression: the text outside
 * parentheses is literal, each parenthesised group is a regular expression (`/assets/(.*)`,
 * `/((?!api/).*)`). Throws on any other path syntax.
 */
export function sourcePattern(source) {
  if (typeof source !== 'string' || !source.startsWith('/')) throw new Error(`vercel.json: a source must be a path: ${source}`)
  let pattern = ''
  let at = 0
  while (at < source.length) {
    const char = source[at]
    if (char === '(') {
      let depth = 0
      let end = at
      for (; end < source.length; end += 1) {
        if (source[end] === '\\') end += 1
        else if (source[end] === '(') depth += 1
        else if (source[end] === ')' && --depth === 0) break
      }
      if (depth !== 0) throw new Error(`vercel.json: an unclosed group in ${source}`)
      pattern += source.slice(at, end + 1)
      at = end + 1
    } else if (/[:*?+{}[\]|^$\\)]/.test(char)) {
      throw new Error(`vercel.json: ${source} uses path syntax this server does not read`)
    } else {
      pattern += char === '.' ? '\\.' : char
      at += 1
    }
  }
  return new RegExp(`^${pattern}$`)
}

/** A rule's source pattern; a rule with conditions (`has`, `missing`) is refused. */
function rulePattern(rule) {
  if ('has' in rule || 'missing' in rule) throw new Error(`vercel.json: conditions on ${rule.source} are not read here`)
  return sourcePattern(rule.source)
}

/** vercel.json's header rules and rewrites, ready to match paths against. */
export async function loadConfig(file = join(ROOT, 'vercel.json')) {
  const config = JSON.parse(await readFile(file, 'utf8'))
  return {
    headers: (config.headers ?? []).map((rule) => ({ pattern: rulePattern(rule), headers: rule.headers })),
    rewrites: (config.rewrites ?? []).map((rule) => {
      if (typeof rule.destination !== 'string' || /[$:]/.test(rule.destination)) {
        throw new Error(`vercel.json: the rewrite of ${rule.source} must go to one fixed file`)
      }
      return { pattern: rulePattern(rule), destination: rule.destination }
    }),
  }
}

/** The headers vercel.json sends for a path: every matching rule's, in order, a later value winning. */
export function headersFor(config, pathname) {
  const found = new Map()
  for (const rule of config.headers) {
    if (!rule.pattern.test(pathname)) continue
    for (const { key, value } of rule.headers) found.set(key.toLowerCase(), [key, value])
  }
  return Object.fromEntries(found.values())
}

/** Where vercel.json rewrites a path that is not a file, or null. */
export function rewriteFor(config, pathname) {
  return config.rewrites.find((rule) => rule.pattern.test(pathname))?.destination ?? null
}

/** Sets vercel.json's headers for `pathname` on a response. */
export function applyHeaders(config, pathname, res) {
  for (const [key, value] of Object.entries(headersFor(config, pathname))) res.setHeader(key, value)
}

/** The file under `dist` for a path (a directory's index.html), or null if it would leave `dist` or is none. */
async function fileFor(dist, pathname) {
  try {
    let path = resolve(dist, `.${decodeURIComponent(pathname)}`)
    if (path !== dist && !path.startsWith(`${dist}${sep}`)) return null
    if ((await stat(path)).isDirectory()) path = join(path, 'index.html')
    return (await stat(path)).isFile() ? path : null
  } catch {
    return null
  }
}

/** The encoding to send text in, from the request's Accept-Encoding. */
function encodingFor(accept) {
  const offered = String(accept ?? '')
    .split(',')
    .map((part) => part.split(';')[0].trim().toLowerCase())
  if (offered.includes('br')) return 'br'
  if (offered.includes('gzip')) return 'gzip'
  return null
}

/**
 * Serves dist/ with vercel.json's headers and rewrites. Returns `(req, res, pathname)`, which
 * answers every request it is given (404 when there is no file and no rewrite).
 */
export function siteHandler(config, dist = DIST) {
  const compressed = new Map()

  return async function serveSite(req, res, pathname) {
    applyHeaders(config, pathname, res)
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405
      res.setHeader('Allow', 'GET, HEAD')
      res.end()
      return
    }

    let file = await fileFor(dist, pathname)
    if (!file) {
      const destination = rewriteFor(config, pathname)
      if (destination) file = await fileFor(dist, destination)
    }
    if (!file) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('Not found')
      return
    }

    const type = extname(file)
    res.setHeader('Content-Type', TYPES[type] ?? 'application/octet-stream')
    const head = req.method === 'HEAD'

    if (COMPRESSIBLE.has(type)) {
      const encoding = encodingFor(req.headers['accept-encoding'])
      res.setHeader('Vary', 'Accept-Encoding')
      let body = compressed.get(`${file} ${encoding}`)
      if (!body) {
        const raw = await readFile(file)
        body =
          encoding === 'br'
            ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
            : encoding === 'gzip'
              ? gzipSync(raw)
              : raw
        compressed.set(`${file} ${encoding}`, body)
      }
      if (encoding) res.setHeader('Content-Encoding', encoding)
      res.statusCode = 200
      res.setHeader('Content-Length', body.length)
      res.end(head ? undefined : body)
      return
    }

    const { size } = await stat(file)
    res.setHeader('Accept-Ranges', 'bytes')
    let start = 0
    let end = size - 1
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''))
    if (range && (range[1] !== '' || range[2] !== '')) {
      if (range[1] === '') {
        start = Math.max(0, size - Number(range[2]))
      } else {
        start = Number(range[1])
        if (range[2] !== '') end = Math.min(Number(range[2]), size - 1)
      }
      if (start > end || start >= size) {
        res.statusCode = 416
        res.setHeader('Content-Range', `bytes */${size}`)
        res.end()
        return
      }
      res.statusCode = 206
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
    } else {
      res.statusCode = 200
    }
    res.setHeader('Content-Length', end - start + 1)
    if (head || size === 0) {
      res.end()
      return
    }
    createReadStream(file, { start, end }).pipe(res)
  }
}

// Run directly: serve dist/ on its own, as the site's preview for the e2e tests and Lighthouse.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const flag = process.argv.indexOf('--port')
  const port = flag === -1 ? 4173 : Number(process.argv[flag + 1])
  try {
    await stat(join(DIST, 'index.html'))
  } catch {
    console.error('No build in dist/. Run npm run build first.')
    process.exit(1)
  }
  const serveSite = siteHandler(await loadConfig())
  createServer((req, res) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost')
    serveSite(req, res, pathname).catch(() => {
      if (!res.headersSent) res.statusCode = 500
      res.end()
    })
  }).listen(port, () => {
    console.log(`Serving dist/ with vercel.json's headers on http://localhost:${port}`)
  })
}
