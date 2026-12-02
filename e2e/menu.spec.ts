import { expect, test, type Page } from '@playwright/test'

/*
 * The menu (Task S4): each drink in the bar turns once round as its section crosses the screen,
 * played frame by frame from its sequence, and turns by hand with a drag, the arrow keys or its
 * Turn left and Turn right buttons. The player marks the frame it has drawn in `data-frame`, and
 * `data-live="ready"` once it has drawn. The counter is a listbox of the drinks' first frames.
 */

const DRINKS: [string, string][] = [
  ['Last Tram', '2.80'],
  ['Fog Line', '3.40'],
  ['Lantern', '4.20'],
  ['Sodium', '4.60'],
  ['Night Ferry', '4.80'],
  ['Low Tide', '5.20'],
  ['Umbra', '4.90'],
  ['Wet Cobble', '4.70'],
  ['Three O’Clock', '5.40'],
]

function collectProblems(page: Page): string[] {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  return problems
}

/**
 * Open the menu and show intent once its page is there: the route loads as a chunk of its own, and
 * a pointer move before the page has mounted reaches no intent gate.
 */
async function openMenu(page: Page): Promise<void> {
  await page.goto('/menu')
  await expect(page.getByRole('heading', { level: 1, name: 'Menu' })).toBeVisible()
  await expect(page.locator('section.drink')).toHaveCount(DRINKS.length)
  await page.mouse.move(400, 300)
}

/** Scroll so a drink's section is centred on the screen, and let the scroll settle. */
async function centreDrink(page: Page, id: string): Promise<void> {
  const y = await page.evaluate((drink) => {
    const box = document.getElementById(`drink-${drink}`)!.getBoundingClientRect()
    return box.top + scrollY + box.height / 2 - innerHeight / 2
  }, id)
  await page.evaluate((target) => window.scrollTo(0, target), y)
  await page.waitForTimeout(800)
}

/** The frame a drink's player has drawn, or null before its first. */
async function drawnFrame(page: Page, id: string): Promise<number | null> {
  const frame = await page.locator(`#drink-${id} figure`).getAttribute('data-frame')
  return frame === null ? null : Number(frame)
}

test('every drink’s name, notes and price are text, each with Add to order', async ({ page }) => {
  await page.goto('/menu')
  await expect(page.getByRole('heading', { level: 1, name: 'Menu' })).toBeVisible()
  for (const [name, price] of DRINKS) {
    const section = page.locator('section.drink', { has: page.getByRole('heading', { level: 3, name, exact: true }) })
    await expect(section).toHaveCount(1)
    // The price is kinetic type: its whole text for reading, beside its letters for the eye.
    await expect(section.locator('.drink-price .kinetic-text')).toHaveText(price)
    await expect(section.getByRole('button', { name: /^Add to order/ })).toHaveCount(1)
  }
})

test('a drink turns with its Turn right button once its frames have drawn', async ({ page }) => {
  test.setTimeout(60_000)
  const problems = collectProblems(page)
  await openMenu(page)
  await centreDrink(page, 'fog-line')
  const figure = page.locator('#drink-fog-line figure')
  await expect(figure).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  // Centred on the screen, its front to the visitor: frame 0, the approved still.
  await expect.poll(() => drawnFrame(page, 'fog-line'), { timeout: 15_000 }).toBe(0)

  await page.getByRole('button', { name: 'Turn Fog Line right' }).click()
  // A turn to the right plays the clip backwards, as scrolling down does, round the seam.
  await expect.poll(() => drawnFrame(page, 'fog-line'), { timeout: 10_000 }).toBe(57)
  await page.getByRole('button', { name: 'Turn Fog Line left' }).click()
  await expect.poll(() => drawnFrame(page, 'fog-line'), { timeout: 10_000 }).toBe(0)
  expect(problems).toEqual([])
})

test('a drink turns with a sideways drag', async ({ page }) => {
  test.setTimeout(60_000)
  await openMenu(page)
  await centreDrink(page, 'lantern')
  const figure = page.locator('#drink-lantern figure')
  await expect(figure).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  await expect.poll(() => drawnFrame(page, 'lantern'), { timeout: 15_000 }).toBe(0)

  const box = (await page.locator('#drink-lantern .frame-sequence__media').boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let step = 1; step <= 8; step++) await page.mouse.move(x + step * 12, y)
  await page.mouse.up()
  await expect.poll(() => drawnFrame(page, 'lantern'), { timeout: 10_000 }).not.toBe(0)
})

test('the counter is a listbox the keyboard works, jumping to the chosen drink', async ({ page }) => {
  await page.goto('/menu')
  const counter = page.getByRole('listbox', { name: 'Drinks on the counter' })
  await expect(counter.getByRole('option')).toHaveCount(DRINKS.length)
  await expect(counter.getByRole('option').first().locator('img')).toHaveAttribute('src', '/sequences/cup-crema/m/f001.webp')
  await expect(page.locator('.counter canvas')).toHaveCount(0)
  await counter.focus()
  await page.keyboard.press('ArrowRight')
  await expect(counter.getByRole('option', { name: 'Fog Line 3.40' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 3, name: 'Fog Line' })).toBeFocused()
})

test('the page does not shift while the drinks’ frames load', async ({ page }) => {
  test.setTimeout(60_000)
  await page.addInitScript(() => {
    const shifts: number[] = []
    ;(window as Window & { layoutShifts?: number[] }).layoutShifts = shifts
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) shifts.push(entry.value)
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await openMenu(page)
  for (const id of ['last-tram', 'sodium', 'three-oclock']) {
    await centreDrink(page, id)
    await expect(page.locator(`#drink-${id} figure`)).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  }
  await page.waitForTimeout(500)
  const shifts = await page.evaluate(() => (window as Window & { layoutShifts?: number[] }).layoutShifts!)
  expect(shifts.reduce((sum, value) => sum + value, 0)).toBeLessThan(0.01)
})

test('under reduced motion every drink is its still, and its buttons step it round', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openMenu(page)
  const still = page.locator('#drink-fog-line figure img')
  await expect(still).toHaveAttribute('src', '/sequences/fog-line/d/f001.webp')
  await page.getByRole('button', { name: 'Turn Fog Line right' }).click()
  await expect(still).toHaveAttribute('src', '/sequences/fog-line/d/f058.webp')
  await expect(page.locator('canvas')).toHaveCount(0)
})
