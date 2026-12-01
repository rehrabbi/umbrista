import { expect, test, type Page } from '@playwright/test'
import pg from 'pg'
import { API_PORT, E2E_NOW } from './forms-env'

/*
 * The three visitor actions end to end: the built site and the real functions on the forms' test
 * server (e2e/api-server.ts), against a migrated Postgres. Each test then reads the database, so a
 * form that only looks right cannot pass.
 */

if (process.env.CI && !process.env.DATABASE_URL) throw new Error('DATABASE_URL must be set in CI for the forms’ tests.')

test.skip(!process.env.DATABASE_URL, 'The forms need a database: set DATABASE_URL to a migrated one (CI has one).')

test.use({ baseURL: `http://localhost:${API_PORT}` })

/** Rows from the database, as the app's own role. */
async function rows<T>(sql: string, params: unknown[]): Promise<T[]> {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await client.connect()
  try {
    return (await client.query(sql, params)).rows as T[]
  } finally {
    await client.end()
  }
}

/** A documentation address (TEST-NET-2) of the test's own, so each test has its own rate limits. */
function visitorAddress(): string {
  return `198.51.100.${1 + Math.floor(Math.random() * 254)}`
}

async function codeIn(page: Page, region: string): Promise<string> {
  const code = page.getByRole('region', { name: region }).locator('.confirmation-code')
  await expect(code).toHaveText(/^UMB-[2-9A-HJ-NP-TV-Z]{6}$/)
  return (await code.textContent()) ?? ''
}

/**
 * Sets the browser to the functions' fixed moment (forms-env.ts), for the pages that offer times.
 * Only those: the menu and Brew-your-own measure their frames against the clock.
 */
async function atCafeTime(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(E2E_NOW))
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // Test-only: off Vercel anyone can set x-real-ip; here it gives each test its own visitor.
  await page.setExtraHTTPHeaders({ 'x-real-ip': visitorAddress() })
  // A page that fails to draw says why in the test's output.
  page.on('pageerror', (error) => console.log(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(`console: ${message.text()}`)
  })
})

test('reserves a table, once however often Book is pressed', async ({ page }) => {
  const name = `Ines ${Date.now()}`
  await atCafeTime(page)
  await page.goto('/reserve')
  await page.getByLabel('Night', { exact: true }).selectOption('2026-12-03')
  await page.getByLabel(/^Time/).selectOption('01:30')
  await page.getByLabel('How many of you').selectOption('3')
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Phone number').fill('+351 912 345 678')
  await page.getByRole('button', { name: 'Book the table' }).dblclick()

  const confirmation = page.getByRole('region', { name: 'Your table is booked' })
  await expect(confirmation).toContainText('Nothing is prepared, and no one will call.')
  await expect(confirmation).toContainText('01:30 café time')
  const code = await codeIn(page, 'Your table is booked')

  const booked = await rows<{ code: string; party: number; arrives_at: Date; night: string }>(
    `select code, party, arrives_at, to_char(night, 'YYYY-MM-DD') as night from public.reservations where name = $1`,
    [name],
  )
  // 01:30 on the night of 3 December is the morning of the 4th.
  expect(booked).toEqual([{ code, party: 3, arrives_at: new Date('2026-12-04T01:30:00Z'), night: '2026-12-03' }])
})

test('orders from the menu and from Brew-your-own, priced by the server, and empties the cart', async ({ page }) => {
  const name = `Teo ${Date.now()}`
  await page.goto('/menu')
  await expect(page.getByRole('heading', { level: 1, name: 'Menu' })).toBeVisible()
  // The drink's name is in a visually hidden span; Chromium names the button "Add to order : Fog Line".
  await page.getByRole('button', { name: /^Add to order\s*:\s*Fog Line$/ }).click()
  await page.getByRole('button', { name: /^Add to order\s*:\s*Burnt custard tart$/ }).click()

  await page.goto('/brew')
  await page.getByRole('radio', { name: 'Sidamo', exact: true }).check({ force: true })
  await page.getByRole('radio', { name: 'Light', exact: true }).check({ force: true })
  await page.getByRole('radio', { name: 'Lungo', exact: true }).check({ force: true })
  await page.getByRole('radio', { name: 'Oat milk', exact: true }).check({ force: true })
  await page.getByLabel('Name the drink (optional)').fill('Small hours')
  await page.getByRole('button', { name: 'Add to order', exact: true }).click()

  await atCafeTime(page)
  await page.goto('/order')
  await expect(page.getByRole('list', { name: 'Your order' }).getByRole('listitem')).toHaveCount(3)
  await page.getByLabel(/^Pickup time/).selectOption('22:00')
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Phone number').fill('912 345 678')
  await page.getByRole('button', { name: 'Place the order' }).click()

  const confirmation = page.getByRole('region', { name: 'Your order is in' })
  // Fog Line 3.40, the tart 3.20, and the brew: lungo 3.00, Sidamo 0.60, oat milk 1.00.
  await expect(confirmation).toContainText('11.20 crowns')
  await expect(confirmation).toContainText('22:00 café time')
  await expect(confirmation).toContainText('Nothing is prepared, and no one will call.')
  const code = await codeIn(page, 'Your order is in')

  const [order] = await rows<{ id: string; code: string; total: number; night: string; pickup_at: Date }>(
    `select id, code, total, to_char(night, 'YYYY-MM-DD') as night, pickup_at from public.orders where name = $1`,
    [name],
  )
  expect(order).toMatchObject({ code, total: 1120, night: '2026-12-01', pickup_at: new Date('2026-12-01T22:00:00Z') })
  const lines = await rows<{ item_id: string; name: string; qty: number; unit_price: number }>(
    'select item_id, name, qty, unit_price from public.order_lines where order_id = $1 order by line',
    [order!.id],
  )
  expect(lines).toEqual([
    { item_id: 'fog-line', name: 'Fog Line', qty: 1, unit_price: 340 },
    { item_id: 'burnt-custard-tart', name: 'Burnt custard tart', qty: 1, unit_price: 320 },
    { item_id: 'custom', name: 'Small hours', qty: 1, unit_price: 460 },
  ])

  await page.goto('/order')
  await expect(page.getByText('Your order is empty.', { exact: false })).toBeVisible()
})

test('joins the list, and says no email will be sent', async ({ page }) => {
  const email = `guest-${Date.now()}@example.com`
  await page.goto('/join')
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Join the list' }).click()

  const confirmation = page.getByRole('region', { name: 'You are on the list' })
  await expect(confirmation).toContainText('No email will ever be sent.')
  expect(await rows('select 1 from public.subscribers where email = $1', [email])).toHaveLength(1)
})
