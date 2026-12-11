import { expect, test, type Page } from '@playwright/test'
import pg from 'pg'
import { DEMO_MARKER, seedDemo } from '../server/demo'
import { API_PORT, E2E_NOW } from './forms-env'

/*
 * The staff demo end to end: the built site and the real functions on the forms' test server
 * (e2e/api-server.ts, on the fixed clock of forms-env.ts, where tonight is the night of Tuesday
 * 1 December 2026), against a migrated Postgres. The demo is seeded for that night as the demo's
 * own role before each try; the test starts the demo from the staff page with no account, sees the
 * banner and the invented records, seats a demo table, reads the database to check that only the
 * demo changed, and leaves the demo.
 */

const APP = process.env.DATABASE_URL
const DEMO = process.env.DEMO_DATABASE_URL

if (process.env.CI && !(APP && DEMO)) throw new Error('DATABASE_URL and DEMO_DATABASE_URL must be set in CI for the staff demo test.')

test.skip(!APP || !DEMO, 'The staff demo needs a database: set DATABASE_URL and DEMO_DATABASE_URL to a migrated one (CI has one).')

test.use({ baseURL: `http://localhost:${API_PORT}` })

/** Rows from the database through `connectionString`: the app's role (real) or the demo's (demo). */
async function rows<T>(connectionString: string | undefined, sql: string, params: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString })
  await client.connect()
  try {
    return (await client.query(sql, params)).rows as T[]
  } finally {
    await client.end()
  }
}

/** A documentation address (TEST-NET-3) of the test's own, so it has its own rate limits. */
function visitorAddress(): string {
  return `203.0.113.${1 + Math.floor(Math.random() * 254)}`
}

/** The status of a staff list, fetched by the page itself, with its own cookie. */
function listStatus(page: Page): Promise<number> {
  return page.evaluate(async () => (await fetch('/api/staff/list?kind=reservations')).status)
}

/** Real reservations seated with no staff member as who: a write from the demo would leave one. */
const SEATED_BY_NOBODY = `select count(*)::int as count from public.reservations where status = 'seated' and status_changed_by is null`

test.beforeEach(async () => {
  // Each try (CI retries once) starts from the seed, so a table seated by an earlier try is booked again.
  const client = new pg.Client({ connectionString: DEMO })
  await client.connect()
  try {
    await seedDemo(client, new Date(E2E_NOW))
  } finally {
    await client.end()
  }
})

test('starts the demo with no account, seats a demo table and leaves; no real record changes', async ({ page }) => {
  // Test-only: off Vercel anyone can set x-real-ip; here it gives the test its own visitor.
  await page.setExtraHTTPHeaders({ 'x-real-ip': visitorAddress() })
  page.on('pageerror', (error) => console.log(`pageerror: ${error.message}`))
  const [before] = await rows<{ count: number }>(APP, SEATED_BY_NOBODY)

  await page.goto('/staff')
  await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible()
  await page.getByRole('button', { name: 'Try the staff view' }).click()

  const banner = page.getByRole('region', { name: 'Demo' })
  await expect(banner).toContainText('This is the demo: invented records, reset every night.')

  const cookie = (await page.context().cookies()).find((candidate) => candidate.name === '__Host-umbrista_session')
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax', path: '/' })
  // A demo session's cookie lasts 2 hours.
  expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(7000)
  expect(cookie!.expires - Date.now() / 1000).toBeLessThanOrEqual(7200)

  // The seed's records, under tonight.
  const tableRow = page.getByRole('table', { name: 'Reservations' }).getByRole('row').filter({ hasText: DEMO_MARKER })
  await expect(tableRow).toContainText('Tonight, Tuesday 1 December')
  await expect(tableRow).toContainText('21:30')
  await expect(tableRow).toContainText('Ada Morrow')
  await expect(page.getByRole('table', { name: 'Orders' })).toContainText('2 × Fog Line')
  await expect(page.getByRole('table', { name: 'The list' })).toContainText('night.owl@example.com')

  await page.getByRole('button', { name: `Seat ${DEMO_MARKER}` }).click()
  await expect(tableRow).toContainText('Seated')
  await expect(page.getByRole('button', { name: `Seat ${DEMO_MARKER}` })).toHaveCount(0)
  await expect(banner).toBeVisible()

  // The demo changed, with no staff member as who; the real tables did not.
  const [seated] = await rows<{ status: string; status_changed_by: string | null; status_changed_at: Date | null }>(
    DEMO,
    'select status, status_changed_by, status_changed_at from demo.reservations where code = $1',
    [DEMO_MARKER],
  )
  expect(seated).toMatchObject({ status: 'seated', status_changed_by: null })
  expect(seated?.status_changed_at).toBeInstanceOf(Date)
  expect(await rows(APP, 'select 1 from public.reservations where code = $1', [DEMO_MARKER])).toEqual([])
  expect(await rows<{ count: number }>(APP, SEATED_BY_NOBODY)).toEqual([before])

  expect(await listStatus(page)).toBe(200)
  await page.getByRole('button', { name: 'Leave the demo' }).click()
  await expect(page.getByLabel('Email address')).toBeVisible()
  await expect(banner).toHaveCount(0)
  expect(await listStatus(page)).toBe(401)
})
