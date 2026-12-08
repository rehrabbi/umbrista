import { expect, test, type Page } from '@playwright/test'
import pg from 'pg'
import { hashPassword } from '../server/password'
import { API_PORT } from './forms-env'

/*
 * The staff view end to end: the built site and the real functions on the forms' test server
 * (e2e/api-server.ts, on the fixed clock of forms-env.ts, where tonight is the night of Tuesday
 * 1 December 2026), against a migrated Postgres. A staff member is added straight into the
 * database as the owner, as `npm run create-staff` would; a reservation and an order are made
 * through the real API; the test signs in, seats the table and readies the order, then reads the
 * database to check who changed them and when, and signs out.
 */

const OWNER = process.env.MIGRATE_DATABASE_URL
const APP = process.env.DATABASE_URL

if (process.env.CI && !(OWNER && APP)) throw new Error('MIGRATE_DATABASE_URL and DATABASE_URL must be set in CI for the staff tests.')

test.skip(!OWNER || !APP, 'The staff view needs a database: set MIGRATE_DATABASE_URL and DATABASE_URL to a migrated one (CI has one).')

test.use({ baseURL: `http://localhost:${API_PORT}` })

/** Rows from the database, as `role`: the owner (who alone may add staff) or the app's own role. */
async function rows<T>(role: 'owner' | 'app', sql: string, params: unknown[]): Promise<T[]> {
  const client = new pg.Client({ connectionString: role === 'owner' ? OWNER : APP })
  await client.connect()
  try {
    return (await client.query(sql, params)).rows as T[]
  } finally {
    await client.end()
  }
}

/** A documentation address (TEST-NET-2) of the test's own, so it has its own rate limits. */
function visitorAddress(): string {
  return `198.51.100.${1 + Math.floor(Math.random() * 254)}`
}

/** The status of a staff list, fetched by the page itself, with its own cookie. */
function listStatus(page: Page): Promise<number> {
  return page.evaluate(async () => (await fetch('/api/staff/list?kind=reservations')).status)
}

test('signs in, seats tonight’s table and readies tonight’s order, then signs out', async ({ page }) => {
  const stamp = Date.now()
  const email = `staff-${stamp}@example.com`
  // Test only: a throwaway password, hashed at bcrypt's lowest cost so the test stays quick.
  const password = `test-only password ${stamp}`
  const [staff] = await rows<{ id: string }>(
    'owner',
    'insert into public.staff (email, name, password_hash) values ($1, $2, $3) returning id',
    [email, 'Mara Quint', await hashPassword(password, 4)],
  )
  const staffId = staff!.id

  // Test-only: off Vercel anyone can set x-real-ip; here it gives the test its own visitor.
  const visitor = { 'x-real-ip': visitorAddress() }
  await page.setExtraHTTPHeaders(visitor)
  page.on('pageerror', (error) => console.log(`pageerror: ${error.message}`))

  const reserved = await page.request.post('/api/reservations', {
    headers: { ...visitor, 'Idempotency-Key': crypto.randomUUID() },
    data: { night: '2026-12-01', time: '23:00', party: 2, name: `Ines ${stamp}`, phone: '+351 912 345 678' },
  })
  expect(reserved.status()).toBe(201)
  const { code: table } = (await reserved.json()) as { code: string }

  const ordered = await page.request.post('/api/orders', {
    headers: { ...visitor, 'Idempotency-Key': crypto.randomUUID() },
    data: { pickup: '22:30', name: `Teo ${stamp}`, phone: '912 345 678', lines: [{ kind: 'item', id: 'fog-line', qty: 2 }] },
  })
  expect(ordered.status()).toBe(201)
  const { code: order } = (await ordered.json()) as { code: string }

  await page.goto('/staff')
  await expect(page.getByRole('heading', { level: 1, name: 'Staff' })).toBeVisible()
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Signed in as Mara Quint.')).toBeVisible()

  const cookie = (await page.context().cookies()).find((candidate) => candidate.name === '__Host-umbrista_session')
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax', path: '/' })

  // Both are under tonight.
  const tableRow = page.getByRole('table', { name: 'Reservations' }).getByRole('row').filter({ hasText: table })
  await expect(tableRow).toContainText('Tonight, Tuesday 1 December')
  await expect(tableRow).toContainText('23:00')
  const orderRow = page.getByRole('table', { name: 'Orders' }).getByRole('row').filter({ hasText: order })
  await expect(orderRow).toContainText('Tonight, Tuesday 1 December')
  await expect(orderRow).toContainText('2 × Fog Line')

  await page.getByRole('button', { name: `Seat ${table}` }).click()
  await expect(tableRow).toContainText('Seated')
  await expect(page.getByRole('button', { name: `Seat ${table}` })).toHaveCount(0)

  await page.getByRole('button', { name: `Ready ${order}` }).click()
  // The Ready button goes once the server has said 204; the row then says Ready as its status.
  await expect(page.getByRole('button', { name: `Ready ${order}` })).toHaveCount(0)
  await expect(orderRow.getByRole('cell', { name: 'Ready', exact: true })).toBeVisible()

  const [seated] = await rows<{ status: string; status_changed_by: string; status_changed_at: Date | null }>(
    'app',
    'select status, status_changed_by, status_changed_at from public.reservations where code = $1',
    [table],
  )
  expect(seated).toMatchObject({ status: 'seated', status_changed_by: staffId })
  expect(seated?.status_changed_at).toBeInstanceOf(Date)
  const [ready] = await rows<{ status: string; status_changed_by: string; status_changed_at: Date | null }>(
    'app',
    'select status, status_changed_by, status_changed_at from public.orders where code = $1',
    [order],
  )
  expect(ready).toMatchObject({ status: 'ready', status_changed_by: staffId })
  expect(ready?.status_changed_at).toBeInstanceOf(Date)

  expect(await listStatus(page)).toBe(200)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByLabel('Email address')).toBeVisible()
  expect(await listStatus(page)).toBe(401)
  expect(await rows('app', 'select 1 from public.sessions where staff_id = $1', [staffId])).toEqual([])
})
