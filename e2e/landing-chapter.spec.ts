import { expect, test, type Page } from '@playwright/test'

/*
 * The landing's journey (owner decision 2026-11-27): the craft film as the hero, with the promise
 * rising letter by letter; then the cup under the lamp, the street at dusk, the window and the last
 * cup, all four told over one pinned stage that plays the hero sequence frame by frame as the
 * visitor scrolls (Task S3). The player marks the frame it has drawn in `data-frame`.
 */

test.use({ viewport: { width: 1440, height: 900 } })

const PROMISE = 'We open when the light goes.'

function collectProblems(page: Page): string[] {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  return problems
}

async function lettersShown(page: Page): Promise<{ shown: number; letters: number }> {
  return page.evaluate(() => {
    const letters = [...document.querySelectorAll<HTMLElement>('[data-letter]')]
    return { shown: letters.filter((letter) => Number(getComputedStyle(letter).opacity) > 0.99).length, letters: letters.length }
  })
}

/** The hero frame the stage has drawn, or null before its first. */
async function drawnFrame(page: Page): Promise<number | null> {
  const frame = await page.locator('.cup-stage figure').getAttribute('data-frame')
  return frame === null ? null : Number(frame)
}

/** Where a selector's top is, measured from the top of the page. */
async function pageTop(page: Page, selector: string): Promise<number> {
  return page.evaluate((s) => document.querySelector(s)!.getBoundingClientRect().top + scrollY, selector)
}

/**
 * Scroll to `y`: wheel notches most of the way (through the smoothing, as a visitor does), then the
 * last stretch directly, so a test never chases the smoothing round and round its target.
 */
async function wheelTo(page: Page, y: number) {
  for (let i = 0; i < 40; i++) {
    const at = await page.evaluate(() => scrollY)
    if (Math.abs(at - y) <= 160) break
    await page.mouse.wheel(0, Math.max(-150, Math.min(150, y - at)))
    await page.waitForTimeout(80)
  }
  // Let the smoothing come to rest before the last step, so it cannot carry the page past it.
  await page.waitForTimeout(1200)
  await page.evaluate((target) => window.scrollTo(0, target), y)
  await page.waitForTimeout(500)
}

test('the h1 names the café and its promise before anything moves', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(`Umbrista ${PROMISE}`)
})

test('the hero: the promise rises into place on its own, with the line, the time and the actions readable', async ({ page }) => {
  const problems = collectProblems(page)
  await page.goto('/')
  await expect.poll(async () => (await lettersShown(page)).shown, { timeout: 10_000 }).toBe((await lettersShown(page)).letters)
  await expect(page.getByText('A coffee bar in Calvessa, lit from dusk until three.')).toBeVisible()
  await expect(page.getByText(/café time/).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Reserve a table' }).first()).toBeVisible()
  expect(problems).toEqual([])
})

test('the hero stage is pinned for the whole of chapters 2 to 5: frame 0 as it pins, the last frame as it lets go', async ({ page }) => {
  // Many wheel notches, each waiting for the smoothing: on a busy CI runner this takes a while.
  test.setTimeout(90_000)
  await page.goto('/')
  await page.mouse.move(700, 400)
  await page.mouse.wheel(0, 10)
  await expect(page.locator('.journey')).toHaveAttribute('data-journey', 'playing')
  const figure = page.locator('.cup-stage figure')
  const half = await page.evaluate(() => innerHeight / 2)

  // The pin starts as the journey's top reaches the top of the screen: the cup chapter's top is
  // then at the middle of the screen, where the journey is measured, so the hero is at frame 0.
  await wheelTo(page, await pageTop(page, '.journey'))
  expect((await page.locator('.cup-stage').boundingBox())!.y, 'pin start').toBe(0)
  await expect(figure).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  await expect.poll(() => drawnFrame(page), { message: 'pin start', timeout: 15_000 }).toBe(0)

  for (const id of ['cup', 'dusk', 'window', 'last-cup']) {
    await wheelTo(page, (await pageTop(page, `section[data-chapter="${id}"]`)) + 200)
    expect((await page.locator('.cup-stage').boundingBox())!.y, id).toBe(0)
  }

  // The last chapter's bottom at the middle of the screen: the journey's end, still pinned, on the
  // last frame.
  const lastBottom = await page.evaluate(() => {
    const last = document.querySelector('section[data-chapter="last-cup"]')!
    return last.getBoundingClientRect().bottom + scrollY
  })
  await wheelTo(page, lastBottom - half)
  expect((await page.locator('.cup-stage').boundingBox())!.y, 'pin end').toBe(0)
  await expect.poll(() => drawnFrame(page), { message: 'pin end', timeout: 15_000 }).toBe(119)
})

test('scrolling from the cup chapter to the last cup plays the hero forwards, frame by frame', async ({ page }) => {
  // Many wheel notches, each waiting for the smoothing: on a busy CI runner this takes a while.
  test.setTimeout(90_000)
  const problems = collectProblems(page)
  await page.goto('/')
  await page.mouse.move(700, 400)
  await page.mouse.wheel(0, 10)
  await expect(page.locator('.journey')).toHaveAttribute('data-journey', 'playing')
  const figure = page.locator('.cup-stage figure')

  const seen: number[] = []
  for (const id of ['cup', 'dusk', 'window', 'last-cup']) {
    const selector = `section[data-chapter="${id}"]`
    const top = await pageTop(page, selector)
    const height = await page.evaluate((s) => document.querySelector<HTMLElement>(s)!.offsetHeight, selector)
    const screen = await page.evaluate(() => innerHeight)
    // The chapter's middle at the middle of the screen: the journey is halfway through it.
    await wheelTo(page, top + height / 2 - screen / 2)
    await expect(figure).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
    const previous = seen.at(-1) ?? -1
    // The nearest loaded frame is drawn first; it catches up as the frames arrive.
    await expect.poll(() => drawnFrame(page), { message: id, timeout: 15_000 }).toBeGreaterThan(previous)
    await page.waitForTimeout(800)
    seen.push((await drawnFrame(page))!)
  }
  for (let i = 1; i < seen.length; i++) expect(seen[i], `chapter ${i + 2}`).toBeGreaterThan(seen[i - 1]!)
  // Roughly each chapter's middle of 120 frames: 15, 45, 75, 105.
  expect(seen[0]).toBeLessThan(40)
  expect(seen.at(-1)).toBeGreaterThan(80)
  expect(problems).toEqual([])
})

test('the page does not shift while the hero frames load', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => {
    const shifts: number[] = []
    ;(window as Window & { layoutShifts?: number[] }).layoutShifts = shifts
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) shifts.push(entry.value)
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.goto('/')
  await page.mouse.move(700, 400)
  for (const id of ['cup', 'window', 'last-cup']) {
    await wheelTo(page, (await pageTop(page, `section[data-chapter="${id}"]`)) + 200)
  }
  await expect(page.locator('.cup-stage figure')).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  await page.waitForTimeout(1000)
  const shifts = await page.evaluate(() => (window as Window & { layoutShifts?: number[] }).layoutShifts!)
  expect(shifts.reduce((sum, value) => sum + value, 0)).toBe(0)
})

test('under reduced motion the chapters are still: no pin, no canvas, the title whole', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const { shown, letters } = await lettersShown(page)
  expect(shown).toBe(letters)
  await expect(page.locator('.journey')).toHaveAttribute('data-motion', 'still')
  await expect(page.locator('.cup-stage')).toHaveCount(0)
  // Nothing in the journey is pinned.
  const sticky = await page.evaluate(
    () => [...document.querySelectorAll<HTMLElement>('.journey *')].filter((element) => getComputedStyle(element).position === 'sticky').length,
  )
  expect(sticky).toBe(0)
  await page.mouse.move(700, 300)
  await page.waitForTimeout(500)
  await expect(page.locator('canvas')).toHaveCount(0)
})

test('the scroll never jumps back when the first wheel loads the choreography mid-scroll', async ({ page }) => {
  // A busy page never goes idle, so the visitor's first wheel is what loads GSAP, while Lenis is
  // already smoothing that same scroll: the moment the loop changes hands.
  await page.addInitScript(() => {
    window.requestIdleCallback = () => 0
  })
  await page.goto('/')
  // No pointer move: the wheel is the visitor's first intent, so it is what loads the choreography.
  // Let the page run on the browser's loop for a while first, so the two clocks are far apart.
  await page.waitForTimeout(1500)
  await page.evaluate(() => {
    const log: number[] = []
    ;(window as Window & { scrollLog?: number[] }).scrollLog = log
    const tick = () => {
      log.push(scrollY)
      if (log.length < 240) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  for (let i = 0; i < 3; i++) {
    await page.mouse.wheel(0, 50)
    await page.waitForTimeout(40)
  }
  await expect.poll(() => page.evaluate(() => (window as Window & { scrollLog?: number[] }).scrollLog!.length)).toBe(240)
  const log = await page.evaluate(() => (window as Window & { scrollLog?: number[] }).scrollLog!)
  // The choreography did load, part way through.
  await expect(page.locator('.journey')).toHaveAttribute('data-journey', 'playing')
  for (let i = 1; i < log.length; i++) expect(log[i], `frame ${i}`).toBeGreaterThanOrEqual(log[i - 1]!)
  expect(log.at(-1)!).toBeGreaterThan(100)
})
