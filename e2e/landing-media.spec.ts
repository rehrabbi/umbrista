import { expect, test, type Page } from '@playwright/test'

function collectProblems(page: Page): string[] {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => {
    problems.push(`pageerror: ${error.message}`)
  })
  return problems
}

const HERO_FRAME = /\/sequences\/hero\/[dm]\/f(\d{3})\.webp$/

/** Every hero frame the page has fetched so far, by its 0-based index. */
function watchHeroFrames(page: Page): number[] {
  const fetched: number[] = []
  page.on('request', (request) => {
    const match = HERO_FRAME.exec(new URL(request.url()).pathname)
    if (match) fetched.push(Number(match[1]) - 1)
  })
  return fetched
}

/** The visitor shows intent (the frames may load) and brings the cup's chapter near. */
async function bringHeroNear(page: Page) {
  await page.mouse.move(400, 300)
  await page.locator('section[data-chapter="cup"]').scrollIntoViewIfNeeded()
}

test('the hero is the craft film: its poster loads first, edge to edge, and the h1 comes first', async ({ page }) => {
  const problems = collectProblems(page)
  await page.goto('/')

  const hero = page.locator('.hero-media img')
  await expect(hero).toHaveAttribute('fetchpriority', 'high')
  await expect(hero).toHaveAttribute('loading', 'eager')
  await expect.poll(() => hero.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  expect(await hero.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/\/media\/steam-loop-poster-\d+\.avif$/)
  // Full bleed: the poster covers the whole width of the screen.
  const box = await hero.boundingBox()
  expect(box!.x).toBe(0)
  expect(box!.width).toBe(page.viewportSize()!.width)
  expect(await page.locator('img[fetchpriority="high"]').count()).toBe(1)

  const first = await page.getByRole('main').locator('h1, img').first().evaluate((el) => el.tagName)
  expect(first).toBe('H1')
  expect(problems).toEqual([])
})

// The film needs no intent: it mounts once the page has loaded and the browser is idle
// (useFilmMayPlay in src/pages/Landing.tsx), so there is no moment before it to assert on.
test('the film is muted, swaps in over its poster once the page is idle, and plays', async ({ page }) => {
  await page.goto('/')
  const video = page.locator('video.hero-film')
  await expect(video).toHaveCount(1)
  await expect(video).toHaveJSProperty('muted', true)
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false)
  await expect(video).toHaveAttribute('data-playing', '')
  const [film, poster] = await Promise.all([video.boundingBox(), page.locator('.hero-media img').boundingBox()])
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(film![key] - poster![key])).toBeLessThanOrEqual(1)
})

test('under reduced motion the hero is its poster and there is no video element', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.hero-media img')).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.locator('video')).toHaveCount(0)
})

test('no hero frame beyond frame 0 is fetched, and no canvas made, until the visitor shows intent', async ({ page }) => {
  const fetched = watchHeroFrames(page)
  await page.goto('/')
  await page.waitForTimeout(2500)
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(fetched.filter((index) => index > 0)).toEqual([])
  await bringHeroNear(page)
  await expect(page.locator('.cup-stage canvas')).toHaveCount(1)
  await expect(page.locator('.cup-stage figure')).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  expect(fetched.length).toBeGreaterThan(1)
})

test('the hero sequence fills the screen edge to edge on the page navy, with no box', async ({ page }) => {
  const problems = collectProblems(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await bringHeroNear(page)
  const stage = page.locator('.cup-stage')
  await expect(stage.locator('figure')).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  await expect(stage.locator('figure')).toHaveAttribute('data-fit', 'cover')
  const [box, canvas] = await Promise.all([stage.boundingBox(), stage.locator('canvas').boundingBox()])
  expect(box!.x).toBe(0)
  expect(box!.width).toBe(1440)
  expect(Math.round(box!.height)).toBe(900)
  // The film covers a stage-sized box shifted a fifth to the right, clear of the copy on the left.
  expect(Math.abs(canvas!.x - 1440 * 0.2)).toBeLessThanOrEqual(1)
  expect(Math.abs(canvas!.width - 1440)).toBeLessThanOrEqual(1)
  expect(Math.abs(canvas!.y - box!.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(canvas!.height - box!.height)).toBeLessThanOrEqual(1)
  for (const element of [stage, stage.locator('figure'), stage.locator('.frame-sequence__media')]) {
    expect(await element.evaluate((el) => getComputedStyle(el).borderRadius)).toBe('0px')
  }
  // The stage never takes a click, a selection or a scroll from the copy over it.
  expect(await stage.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none')
  // Night-dark in both themes: the frames' navy behind them, light text over them.
  expect(await stage.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(13, 20, 40)')
  expect(problems).toEqual([])
})

test('on a phone held upright the whole film is shown at 16:9, full width, with no bars', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await bringHeroNear(page)
  const figure = page.locator('.cup-stage figure')
  await expect(figure).toHaveAttribute('data-fit', 'contain')
  await expect(figure).toHaveAttribute('data-live', 'ready', { timeout: 15_000 })
  // The phone tier, and the stage no wider than the screen.
  await expect(figure.locator('img')).toHaveAttribute('src', /\/sequences\/hero\/m\//)
  const box = await page.locator('.cup-stage').boundingBox()
  expect(box!.x).toBe(0)
  expect(box!.width).toBe(390)
  const film = await figure.boundingBox()
  expect(film!.width).toBe(390)
  expect(Math.abs(film!.height - (390 * 9) / 16)).toBeLessThanOrEqual(1)
})

test('at a medium width the headlines keep clear of the cup', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 })
  await page.goto('/')
  await bringHeroNear(page)
  // The saucer spans 28% to 72% of the frame; the frame covers a stage-sized box shifted a fifth right.
  const saucerLeft = await page.locator('.cup-stage canvas').evaluate((canvas) => {
    const box = canvas.getBoundingClientRect()
    const frameWidth = Math.max(box.width, (box.height * 16) / 9)
    return box.left + box.width / 2 - frameWidth * 0.22
  })
  for (const id of ['cup', 'dusk', 'window', 'last-cup']) {
    const right = await page
      .locator(`section[data-chapter="${id}"] .chapter-line`)
      .evaluate((line) => line.getBoundingClientRect().right)
    expect(right, id).toBeLessThanOrEqual(saucerLeft)
  }
})

test('under reduced motion each chapter shows its own still of the hero, and there is no canvas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const problems = collectProblems(page)
  await page.goto('/')
  await page.mouse.move(400, 300)
  await expect(page.locator('.cup-stage')).toHaveCount(0)
  const stills = { cup: 16, dusk: 46, window: 76, 'last-cup': 106 }
  for (const [id, file] of Object.entries(stills)) {
    const image = page.locator(`section[data-chapter="${id}"] img`)
    await image.scrollIntoViewIfNeeded()
    await expect(image).toHaveAttribute('src', `/sequences/hero/d/f${String(file).padStart(3, '0')}.webp`)
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  }
  await page.waitForTimeout(500)
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(problems).toEqual([])
})
