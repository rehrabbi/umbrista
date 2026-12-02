import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { headersFor, loadConfig, rewriteFor, siteHandler, sourcePattern, type VercelConfig } from './serve-with-headers.mjs'

/*
 * vercel.json's headers and rewrites (the deploy's security headers), and the server that applies
 * them to the build for the end-to-end tests and Lighthouse.
 */

/** The Content Security Policy in the plan's Global Constraints, verbatim. */
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; " +
  "connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"

const SECURITY = {
  'Content-Security-Policy': CSP,
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
}

const YEAR = 'public, max-age=31536000, immutable'
const DAY = 'public, max-age=86400, stale-while-revalidate=604800'

let config: VercelConfig
beforeAll(async () => {
  config = await loadConfig()
})

describe('vercel.json', () => {
  it('sends the security headers and the exact CSP on every route, pages and functions alike', () => {
    for (const path of ['/', '/menu', '/journal/first-night', '/staff', '/api/orders', '/api/staff/me', '/assets/index-abc.js', '/favicon.svg']) {
      expect(headersFor(config, path)).toMatchObject(SECURITY)
    }
  })

  it('sends X-Robots-Tag: noindex on the staff page and the staff functions only', () => {
    for (const path of ['/staff', '/staff/', '/api/staff/login', '/api/staff/me']) {
      expect(headersFor(config, path)['X-Robots-Tag']).toBe('noindex')
    }
    for (const path of ['/', '/menu', '/api/orders', '/staffroom']) {
      expect(headersFor(config, path)['X-Robots-Tag']).toBeUndefined()
    }
  })

  it('caches hashed assets for a year, media and frames for a day, pages not at all, functions never', () => {
    // Only Vite's /assets/ names carry a content hash; a re-cut film or still keeps its name.
    expect(headersFor(config, '/assets/index-abc.js')['Cache-Control']).toBe(YEAR)
    for (const path of ['/sequences/hero/d/f001.webp', '/media/crema-macro-640.avif']) {
      expect(headersFor(config, path)['Cache-Control']).toBe(DAY)
    }
    for (const path of ['/', '/menu', '/index.html', '/spa.html']) {
      expect(headersFor(config, path)['Cache-Control']).toBeUndefined()
    }
    expect(headersFor(config, '/api/orders')['Cache-Control']).toBe('no-store')
  })

  it('rewrites every page to spa.html, and no function, asset, media file or frame', () => {
    for (const path of ['/', '/menu', '/journal/first-night', '/nothing/here', '/api', '/assetsx']) {
      expect(rewriteFor(config, path)).toBe('/spa.html')
    }
    for (const path of [
      '/api/orders',
      '/api/staff/me',
      '/api/cron/nightly',
      '/assets/Menu-old.js',
      '/media/missing-640.avif',
      '/sequences/hero/d/f999.webp',
    ]) {
      expect(rewriteFor(config, path)).toBeNull()
    }
  })

  it('keeps the nightly job on its schedule', async () => {
    const raw = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8')) as { crons: unknown }
    expect(raw.crons).toEqual([{ path: '/api/cron/nightly', schedule: '30 4 * * *' }])
  })
})

describe('sourcePattern', () => {
  it('reads literal paths and parenthesised groups, anchored and case-sensitive', () => {
    expect(sourcePattern('/assets/(.*)').test('/assets/a.js')).toBe(true)
    expect(sourcePattern('/assets/(.*)').test('/x/assets/a.js')).toBe(false)
    expect(sourcePattern('/index.html').test('/indexxhtml')).toBe(false)
    expect(sourcePattern('/staff').test('/Staff')).toBe(false)
    expect(sourcePattern('/((?!api/).*)').test('/api/orders')).toBe(false)
  })

  it('refuses path syntax it does not read', () => {
    expect(() => sourcePattern('/journal/:slug')).toThrow()
    expect(() => sourcePattern('/assets/*')).toThrow()
    expect(() => sourcePattern('/(.*')).toThrow()
  })
})

describe('siteHandler', () => {
  let dist: string
  let server: Server
  let origin: string

  beforeAll(async () => {
    dist = await mkdtemp(join(tmpdir(), 'umbrista-dist-'))
    await mkdir(join(dist, 'assets'))
    await mkdir(join(dist, 'media'))
    await writeFile(join(dist, 'index.html'), '<!doctype html><title>landing</title>')
    await writeFile(join(dist, 'spa.html'), '<!doctype html><title>app</title>')
    await writeFile(join(dist, 'assets', 'app-abc.js'), 'console.log("app")\n'.repeat(50))
    await writeFile(join(dist, 'media', 'loop.webm'), Buffer.from('0123456789'))
    const serveSite = siteHandler(config, dist)
    server = createServer((req, res) => {
      void serveSite(req, res, new URL(req.url ?? '/', 'http://localhost').pathname)
    })
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    await new Promise((done) => server.close(done))
    await rm(dist, { recursive: true, force: true })
  })

  it('serves index.html at / and spa.html for every other page, with the CSP', async () => {
    const landing = await fetch(`${origin}/`)
    expect(await landing.text()).toContain('landing')
    expect(landing.headers.get('content-security-policy')).toBe(CSP)

    const menu = await fetch(`${origin}/menu`)
    expect(menu.status).toBe(200)
    expect(menu.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await menu.text()).toContain('app')
    expect(menu.headers.get('content-security-policy')).toBe(CSP)

    const staff = await fetch(`${origin}/staff`)
    expect(staff.headers.get('x-robots-tag')).toBe('noindex')
  })

  it('compresses text and caches hashed assets', async () => {
    const script = await fetch(`${origin}/assets/app-abc.js`, { headers: { 'accept-encoding': 'gzip' } })
    expect(script.headers.get('content-encoding')).toBe('gzip')
    expect(script.headers.get('cache-control')).toBe(YEAR)
    expect(await script.text()).toContain('console.log("app")')
  })

  it('serves byte ranges, as the video loops ask for', async () => {
    const part = await fetch(`${origin}/media/loop.webm`, { headers: { range: 'bytes=2-5' } })
    expect(part.status).toBe(206)
    expect(part.headers.get('content-range')).toBe('bytes 2-5/10')
    expect(await part.text()).toBe('2345')
  })

  it('answers a missing asset, media file or frame with 404, never with the page', async () => {
    for (const path of ['/assets/x.js', '/media/missing-640.avif', '/sequences/hero/d/f999.webp']) {
      const missing = await fetch(`${origin}${path}`)
      expect(missing.status).toBe(404)
      expect(missing.headers.get('content-type')).not.toMatch(/html/)
      expect(await missing.text()).not.toContain('<!doctype html>')
    }
  })

  it('answers no function: /api/ paths that are not files are 404', async () => {
    const missing = await fetch(`${origin}/api/orders`)
    expect(missing.status).toBe(404)
    expect(missing.headers.get('cache-control')).toBe('no-store')
  })
})
