import { expect, test, type Page } from '@playwright/test'
import { API_PORT } from './forms-env'

/**
 * The Content Security Policy every route must carry, exactly as the plan's Global Constraints
 * give it. Written out here, not read from vercel.json, so a change there fails this test.
 */
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; " +
  "connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"

/** Every route of the router (src/app/routes.tsx), with one journal post for /journal/:slug. */
const ROUTES = [
  '/',
  '/menu',
  '/brew',
  '/story',
  '/visit',
  '/journal',
  '/journal/first-night',
  '/reserve',
  '/order',
  '/join',
  '/privacy',
  '/staff',
]

/**
 * Records every Content Security Policy violation the page reports, from before its first script
 * runs. Read them with `violations(page)`.
 */
async function watchViolations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: string[] = []
    Object.defineProperty(window, 'cspViolations', { value: seen })
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(`${event.violatedDirective} blocked ${event.blockedURI || 'inline'} (${event.sourceFile}:${event.lineNumber})`)
    })
  })
}

async function violations(page: Page): Promise<string[]> {
  await page.waitForLoadState('load')
  return page.evaluate(() => [...((window as unknown as { cspViolations?: string[] }).cspViolations ?? [])])
}

for (const path of ROUTES) {
  test(`${path} loads with one h1, the honesty note, the CSP and no console errors or CSP violations`, async ({ page }) => {
    const problems: string[] = []
    page.on('console', (message) => {
      if (message.type() !== 'error') return
      // This server is the site alone, with no functions, so the staff page's check for a session
      // (/api/staff/me) is answered 404 here; staff.spec.ts runs it against the functions.
      const failedApiCall =
        message.text().startsWith('Failed to load resource') && new URL(message.location().url, 'http://localhost').pathname.startsWith('/api/')
      if (!failedApiCall) problems.push(`console: ${message.text()}`)
    })
    page.on('pageerror', (error) => {
      problems.push(`pageerror: ${error.message}`)
    })
    await watchViolations(page)

    const response = await page.goto(path)

    expect(response?.status()).toBe(200)
    const headers = response?.headers() ?? {}
    expect(headers['content-security-policy']).toBe(CSP)
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['x-robots-tag']).toBe(path === '/staff' ? 'noindex' : undefined)

    // The served HTML: nothing inline for the policy to refuse, and the hero's preload only on `/`.
    const html = (await response?.text()) ?? ''
    expect(html).not.toMatch(/<script(?![^>]*\ssrc=)/i)
    expect(html).not.toMatch(/<style/i)
    expect(html).not.toMatch(/\sstyle=/i)
    expect(html.includes('rel="preload" as="image"')).toBe(path === '/')

    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.getByText('Umbrista is a design project, not a real café.')).toBeVisible()
    expect(await violations(page)).toEqual([])
    expect(problems).toEqual([])
  })
}

// Without the file, the page fallback would answer /robots.txt with HTML, which crawlers read as an
// invalid robots file.
test('robots.txt is the real file, as plain text, and keeps crawlers out of the functions', async ({ request }) => {
  const response = await request.get('/robots.txt')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toMatch(/^text\/plain/)
  const body = await response.text()
  expect(body).not.toMatch(/<html/i)
  expect(body).toMatch(/^User-agent: \*$/m)
  expect(body).toMatch(/^Disallow: \/api\/$/m)
  expect(body).not.toMatch(/^Disallow: \/staff/m)
})

test('the staff functions carry the headers, noindex and no-store, and refuse other methods', async ({ request }) => {
  const url = `http://localhost:${API_PORT}/api/staff/me`

  const signedOut = await request.get(url)
  expect(signedOut.status()).toBe(401)
  expect(signedOut.headers()['content-security-policy']).toBe(CSP)
  expect(signedOut.headers()['x-robots-tag']).toBe('noindex')
  expect(signedOut.headers()['cache-control']).toBe('no-store')

  const wrongMethod = await request.post(url, { data: {} })
  expect(wrongMethod.status()).toBe(405)
  expect(wrongMethod.headers()['allow']).toBe('GET')
})

test('an unknown path shows the not-found page', async ({ page }) => {
  const response = await page.goto('/nothing/here')

  expect(response?.status()).toBe(200)
  expect(response?.headers()['content-security-policy']).toBe(CSP)
  await expect(page.getByRole('heading', { level: 1, name: 'Nothing down here but the dark.' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to the bar' })).toHaveAttribute('href', '/')
})

test('following a nav link moves focus to the new page heading', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Story' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Story' })).toBeFocused()
  await expect(page).toHaveTitle('Story · Umbrista')
})

test('the See it at night switch sets and clears the night look', async ({ page }) => {
  await page.goto('/')
  const html = page.locator('html')
  const toggle = page.getByRole('button', { name: 'See it at night' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(html).toHaveAttribute('data-time', 'night')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(html).toHaveAttribute('data-time', /^(night|day)$/)
})
