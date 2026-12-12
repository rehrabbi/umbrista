import { act, render, screen, waitFor } from '@testing-library/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetSceneGate } from '../scene/gate'
import { CHAPTERS } from '../scene/journey/chapters'
import { journeyProgress } from '../scene/journey/progress'
import { frameUrl } from '../sequence/plan'
import { setIntersecting, useFakeIntersectionObserver } from '../test/intersection'
import { setMatchMedia } from '../test/setup'
import { Landing } from './Landing'

const REDUCED = '(prefers-reduced-motion: reduce)'
const PHONE = '(max-width: 720px)'
const PORTRAIT = '(orientation: portrait)'
const PROMISE = 'We open when the light goes.'
const HERO_ALT = 'The house espresso under the lamp; milk pours in and blooms into a rosetta; the last cup, half drunk.'
/** Under reduced motion, each of chapters 2–5 shows the hero frame at its middle. */
const STILLS = { cup: 15, dusk: 45, window: 75, 'last-cup': 105 } as const
// The choreography loads after intent with a lazy import; allow for a busy machine.
const SLOW = { timeout: 5000 }

/** An image that loads only when the test says so. */
class FakeImage {
  static all: FakeImage[] = []
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  decoding = 'auto'
  naturalWidth = 1280
  naturalHeight = 720
  src = ''
  constructor() {
    FakeImage.all.push(this)
  }
}

const RealImage = window.Image
const realGetContext = HTMLCanvasElement.prototype.getContext
let animationFrames: Map<number, FrameRequestCallback>

useFakeIntersectionObserver()

beforeEach(() => {
  resetSceneGate()
  FakeImage.all = []
  window.Image = FakeImage as unknown as typeof Image
  const context = { drawImage: vi.fn(), clearRect: vi.fn() }
  HTMLCanvasElement.prototype.getContext = function getContext(contextId: string) {
    return contextId === '2d' ? context : null
  } as HTMLCanvasElement['getContext']
  animationFrames = new Map()
  let next = 1
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const handle = next++
    animationFrames.set(handle, callback)
    return handle
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((handle) => {
    animationFrames.delete(handle)
  })
})

afterEach(() => {
  window.Image = RealImage
  HTMLCanvasElement.prototype.getContext = realGetContext
  vi.restoreAllMocks()
  journeyProgress.set(0)
  resetSceneGate()
})

function renderLanding() {
  return render(
    <MemoryRouter>
      <Landing />
    </MemoryRouter>,
  )
}

async function settle(ms = 300) {
  await act(() => new Promise((resolve) => setTimeout(resolve, ms)))
}

/** Run the animation frames waiting now. */
function flush() {
  act(() => {
    const waiting = [...animationFrames.values()]
    animationFrames.clear()
    for (const callback of waiting) callback(performance.now())
  })
}

/** Load every frame asked for, and every frame each arrival asks for in turn. */
function loadAll() {
  act(() => {
    for (let pending = FakeImage.all.find((image) => image.onload); pending; pending = FakeImage.all.find((image) => image.onload)) {
      pending.onload?.()
    }
  })
}

/** The visitor moves the pointer, and the hero sequence is near the screen: its frames may load. */
function intent(container: HTMLElement) {
  act(() => {
    window.dispatchEvent(new Event('pointermove'))
  })
  // Separately: the player starts watching the screen only once the gate has opened.
  act(() => {
    for (const figure of container.querySelectorAll('figure.frame-sequence')) setIntersecting(figure, true)
  })
}

/** Every hero frame the page shows as an <img>. */
function heroImageSources(container: HTMLElement): string[] {
  return [...container.querySelectorAll('img')]
    .map((image) => image.getAttribute('src') ?? '')
    .filter((src) => src.startsWith('/sequences/hero/'))
}

/** Each chapter headline as text: the phrase as assistive technology reads it (KineticTitle). */
function chapterLines(): string[] {
  return screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.querySelector('.visually-hidden')?.textContent ?? heading.textContent ?? '')
}

describe('Landing', () => {
  it('has one h1, naming the café and its promise as text', () => {
    renderLanding()
    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveAccessibleName(`Umbrista ${PROMISE}`)
    expect(headings[0]).toHaveTextContent(PROMISE)
  })

  it('tells the chapters in the owner’s order: the craft, the cup, the street, the window, the last cup', () => {
    const { container } = renderLanding()
    const chapters = [...container.querySelectorAll<HTMLElement>('section[data-chapter]')].map((section) => section.dataset.chapter)
    expect(chapters).toEqual(CHAPTERS.map((chapter) => chapter.id))
    expect(chapters).toEqual(['craft', 'cup', 'dusk', 'window', 'last-cup'])
  })

  it('keeps every later chapter’s headline as text, in order', () => {
    renderLanding()
    expect(chapterLines()).toEqual(CHAPTERS.slice(1).map((chapter) => chapter.line))
    expect(screen.getByText('Drawn by hand in a single pour, and nobody asking you to leave.')).toBeInTheDocument()
  })

  it('tells chapters 3 and 4 as the pour and the rosetta, in the owner’s words', () => {
    const { container } = renderLanding()
    const mark = (id: string) => container.querySelector(`section[data-chapter="${id}"] .chapter-mark`)?.textContent
    expect(mark('dusk')).toBe('The pour')
    expect(mark('window')).toBe('The rosetta')
    expect(screen.getByRole('heading', { level: 2, name: 'The milk goes in from high, and blooms up through the crema.' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'One pour, one leaf at a time, for whoever is still here at two.' })).toBeInTheDocument()
  })

  it('opens on the craft film: its poster is the one priority image, edge to edge', () => {
    const { container } = renderLanding()
    const priority = container.querySelectorAll('img[fetchpriority="high"]')
    expect(priority).toHaveLength(1)
    expect(priority[0]!.getAttribute('src')).toContain('/media/steam-loop-poster-')
    expect(priority[0]).toHaveAttribute('loading', 'eager')
    expect(priority[0]!.closest('section')).toHaveAttribute('data-chapter', 'craft')
    // Every later chapter's media is lazy: the hero sequence's still loads only near the screen.
    intent(container)
    expect(container.querySelectorAll('img:not([fetchpriority="high"])').length).toBeGreaterThan(0)
    for (const image of container.querySelectorAll('img:not([fetchpriority="high"])')) {
      expect(image).toHaveAttribute('loading', 'lazy')
    }
  })

  it('puts the hero copy in the DOM first, with the opening time, the line and the actions', () => {
    renderLanding()
    expect(screen.getAllByText(/café time/).length).toBeGreaterThan(0)
    expect(screen.getByText('A coffee bar in Calvessa, lit from dusk until three.')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Reserve a table' })[0]).toHaveAttribute('href', '/reserve')
    expect(screen.getByRole('link', { name: 'See the menu' })).toHaveAttribute('href', '/menu')
  })

  it('ends with the way on: the menu, brewing, a table and the list', () => {
    renderLanding()
    const next = screen.getByRole('navigation', { name: 'Where next' })
    const links = [...next.querySelectorAll('a')].map((link) => link.getAttribute('href'))
    expect(links).toEqual(['/menu', '/brew', '/reserve', '/join'])
  })

  it('plays the light going out and the sign coming on when motion is allowed', () => {
    const { container } = renderLanding()
    expect(container.querySelector('[data-line="craft"]')).toHaveAttribute('data-state', 'playing')
  })

  it('has no live cup, cup controls or street scene any more', () => {
    const { container } = renderLanding()
    intent(container)
    expect(screen.queryByRole('group', { name: 'Play with the cup' })).toBeNull()
    expect(container.querySelector('[data-scene-host]')).toBeNull()
  })

  it('follows the journey with one ScrollTrigger per chapter, and pins the hero stage', async () => {
    const { container } = renderLanding()
    // Nothing loads the choreography before the visitor shows intent.
    await settle(300)
    expect(ScrollTrigger.getAll()).toHaveLength(0)
    expect(container.querySelector('.journey')).toHaveAttribute('data-motion', 'scroll')
    intent(container)
    await waitFor(() => expect(ScrollTrigger.getAll()).toHaveLength(CHAPTERS.length), SLOW)
    await waitFor(() => expect(container.querySelector('.journey')).toHaveAttribute('data-journey', 'playing'), SLOW)
  }, 15_000)

  it('removes its ScrollTriggers on unmount', async () => {
    const { container, unmount } = renderLanding()
    intent(container)
    await waitFor(() => expect(ScrollTrigger.getAll()).toHaveLength(CHAPTERS.length), SLOW)
    unmount()
    expect(ScrollTrigger.getAll()).toHaveLength(0)
  }, 15_000)
})

describe('Landing’s hero sequence', () => {
  it('stands on one stage across chapters 2 to 5, described once, with its still lazy', () => {
    const { container } = renderLanding()
    intent(container)
    const stages = container.querySelectorAll('.cup-stage')
    expect(stages).toHaveLength(1)
    const figure = stages[0]!.querySelector('figure.frame-sequence')!
    expect(figure).toHaveAttribute('data-mask', 'none')
    const still = screen.getByRole('img', { name: HERO_ALT })
    expect(still).toHaveAttribute('src', frameUrl('hero', 'd', 0))
    expect(still).toHaveAttribute('loading', 'lazy')
    // The stage comes after the hero copy, before the chapters it stands behind.
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(figure.compareDocumentPosition(container.querySelector('section[data-chapter="cup"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('covers the screen when it is wide, and fits the whole cup when it is upright', () => {
    const wide = renderLanding()
    intent(wide.container)
    expect(wide.container.querySelector('.cup-stage figure')).toHaveAttribute('data-fit', 'cover')
    wide.unmount()
    setMatchMedia(PORTRAIT, true)
    const upright = renderLanding()
    expect(upright.container.querySelector('.cup-stage figure')).toHaveAttribute('data-fit', 'contain')
  })

  it('asks for no hero picture at all before the visitor shows intent, and holds the stage’s place', async () => {
    const { container } = renderLanding()
    await settle(300)
    flush()
    // The stage is there (its size is the screen's, so nothing moves later), but empty.
    expect(container.querySelector('.cup-stage')).not.toBeNull()
    expect(container.querySelector('.cup-stage figure')).toBeNull()
    expect(heroImageSources(container)).toEqual([])
    expect(FakeImage.all).toHaveLength(0)
    expect(container.querySelector('canvas')).toBeNull()
    // The gate is what held them: on intent the still of frame 0 appears and the frames start to
    // load, nearest frame 0 first.
    intent(container)
    expect(heroImageSources(container)).toEqual([frameUrl('hero', 'd', 0)])
    flush()
    expect(FakeImage.all.length).toBeGreaterThan(0)
    expect(FakeImage.all[0]!.src).toBe(frameUrl('hero', 'd', 0))
  })

  it('draws the frame for the journey: frame 0 as the cup chapter starts, the last as the last cup ends', () => {
    const { container } = renderLanding()
    intent(container)
    flush()
    loadAll()
    flush()
    const figure = container.querySelector<HTMLElement>('.cup-stage figure')!
    expect(figure).toHaveAttribute('data-live', 'ready')
    expect(screen.getByRole('img', { name: HERO_ALT }).tagName).toBe('CANVAS')

    const frameAt = (journey: number) => {
      act(() => journeyProgress.set(journey))
      flush()
      return figure.dataset.frame
    }
    expect(frameAt(0.5)).toBe('0')
    expect(frameAt(1)).toBe('0')
    expect(frameAt(3)).toBe('60')
    expect(frameAt(5)).toBe('119')
    expect(frameAt(1)).toBe('0')
  })

  it('creates its canvas after the hero text', () => {
    const { container } = renderLanding()
    intent(container)
    const canvas = container.querySelector('canvas')!
    expect(canvas).not.toBeNull()
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading.compareDocumentPosition(canvas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('Landing under reduced motion', () => {
  beforeEach(() => {
    setMatchMedia(REDUCED, true)
  })

  it('shows still chapters with fades, the title whole, and creates no ScrollTrigger', async () => {
    const { container } = renderLanding()
    await settle()
    expect(ScrollTrigger.getAll()).toHaveLength(0)
    const chapters = [...container.querySelectorAll('section[data-chapter]')]
    expect(chapters[0]).not.toHaveAttribute('data-fade')
    for (const chapter of chapters.slice(1)) expect(chapter).toHaveAttribute('data-fade')
    expect(container.querySelector('.journey')).toHaveAttribute('data-motion', 'still')
    expect(container.querySelector('[data-line="craft"]')).not.toHaveAttribute('data-state')
    // Each line shows its finished design: nothing follows the scroll.
    for (const chapter of chapters.slice(1)) expect((chapter as HTMLElement).style.getPropertyValue('--p')).toBe('')
    // The film stays its poster.
    expect(container.querySelector('video')).toBeNull()
    intent(container)
    await settle()
    expect(ScrollTrigger.getAll()).toHaveLength(0)
  })

  it('keeps every later chapter’s headline as text, in order', () => {
    renderLanding()
    expect(chapterLines()).toEqual(CHAPTERS.slice(1).map((chapter) => chapter.line))
  })

  it('shows each chapter the hero still for its middle, lazily, described, with no stage and no canvas', () => {
    const { container } = renderLanding()
    intent(container)
    flush()
    expect(container.querySelector('.cup-stage')).toBeNull()
    expect(container.querySelector('canvas')).toBeNull()
    for (const [id, frame] of Object.entries(STILLS)) {
      const images = container.querySelectorAll(`section[data-chapter="${id}"] img`)
      expect(images, id).toHaveLength(1)
      const image = images[0]!
      expect(image).toHaveAttribute('src', frameUrl('hero', 'd', frame))
      expect(image).toHaveAttribute('loading', 'lazy')
      expect(image).toHaveAttribute('width', '1280')
      expect(image).toHaveAttribute('height', '720')
      expect(image.getAttribute('alt')!.length, id).toBeGreaterThan(20)
    }
    const alts = Object.keys(STILLS).map((id) => container.querySelector(`section[data-chapter="${id}"] img`)!.getAttribute('alt'))
    expect(new Set(alts).size).toBe(4)
  })

  it('asks for no still before the visitor shows intent, and holds each one’s place', async () => {
    const { container } = renderLanding()
    await settle(300)
    expect(heroImageSources(container)).toEqual([])
    for (const id of Object.keys(STILLS)) {
      expect(container.querySelectorAll(`section[data-chapter="${id}"] .chapter-still`), id).toHaveLength(1)
    }
    intent(container)
    expect(heroImageSources(container)).toEqual(Object.values(STILLS).map((frame) => frameUrl('hero', 'd', frame)))
  })

  it('uses the phone tier for the stills on a phone', () => {
    setMatchMedia(PHONE, true)
    const { container } = renderLanding()
    intent(container)
    expect(heroImageSources(container)).toEqual(Object.values(STILLS).map((frame) => frameUrl('hero', 'm', frame)))
  })

  it('never scrubs: the stills stay put and no frame is fetched as the journey moves', () => {
    const { container } = renderLanding()
    intent(container)
    const before = heroImageSources(container)
    for (const journey of [1, 2.5, 4, 5]) {
      act(() => journeyProgress.set(journey))
      flush()
    }
    expect(heroImageSources(container)).toEqual(before)
    expect(FakeImage.all).toHaveLength(0)
  })
})
