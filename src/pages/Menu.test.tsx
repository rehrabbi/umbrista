import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DRINKS, MENU } from '../../shared/menu'
import { formatPrice } from '../../shared/money'
import { CartProvider } from '../cart/CartProvider'
import { barProgress } from '../menu/barProgress'
import { resetSceneGate } from '../scene/gate'
import { SEQUENCES } from '../sequence/manifest'
import { frameUrl } from '../sequence/plan'
import { FakeImage, flushFrames, useFakeFrames } from '../test/frames'
import { setIntersecting, useFakeIntersectionObserver } from '../test/intersection'
import { setMatchMedia } from '../test/setup'
import { clearToasts } from '../ui/toast-store'
import Menu from './Menu'

// Which sequences have frames loading or loaded now: a loader joins when it is made and leaves
// when it is released.
const loading = vi.hoisted(() => new Map<string, number>())
vi.mock('../sequence/frameLoader', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../sequence/frameLoader')>()
  return {
    ...actual,
    createFrameLoader: (...args: Parameters<typeof actual.createFrameLoader>) => {
      const [id] = args
      const loader = actual.createFrameLoader(...args)
      loading.set(id, (loading.get(id) ?? 0) + 1)
      const release = loader.release
      return {
        ...loader,
        release() {
          release()
          const left = (loading.get(id) ?? 1) - 1
          if (left > 0) loading.set(id, left)
          else loading.delete(id)
        },
      }
    },
  }
})

const REDUCED = '(prefers-reduced-motion: reduce)'

useFakeIntersectionObserver()
useFakeFrames()

beforeEach(() => {
  resetSceneGate()
  loading.clear()
  sessionStorage.clear()
  clearToasts()
})

afterEach(() => {
  barProgress.set(-1)
  resetSceneGate()
})

function renderMenu() {
  return render(
    <MemoryRouter initialEntries={['/menu']}>
      <CartProvider>
        <Menu />
      </CartProvider>
    </MemoryRouter>,
  )
}

/** The visitor moves the pointer: anything waiting for intent may start. */
function intent() {
  act(() => {
    window.dispatchEvent(new Event('pointermove'))
  })
}

/** Every player on the page is near the screen, and draws. */
function near(container: HTMLElement) {
  act(() => {
    for (const figure of container.querySelectorAll('figure.frame-sequence')) setIntersecting(figure, true)
  })
  flushFrames()
}

/** The sequences whose frames are on their way or loaded now, by their images' URLs. */
function requested(): string[] {
  return FakeImage.all.filter((image) => image.src !== '').map((image) => image.src.split('/')[2]!)
}

describe('Menu', () => {
  it('has one h1 and the key to the prices', () => {
    renderMenu()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Menu' })).toBeInTheDocument()
    expect(screen.getByText('Prices in crowns, the money of Calvessa. Nothing here is for sale.')).toBeInTheDocument()
  })

  it('renders every item as text with its price and an "Add" button naming the item', () => {
    renderMenu()
    for (const item of MENU) {
      const heading = screen.getByRole('heading', { level: 3, name: item.name })
      const section = heading.closest('section, article')!
      expect(within(section as HTMLElement).getByText(item.notes)).toBeInTheDocument()
      expect(within(section as HTMLElement).getByText(formatPrice(item.price))).toBeInTheDocument()
      expect(screen.getByRole('button', { name: `Add to order: ${item.name}` })).toBeInTheDocument()
    }
    expect(screen.getAllByRole('button', { name: /^Add to order/ })).toHaveLength(MENU.length)
  })

  it('shows each night snack with its photograph, named, once the visitor shows intent', () => {
    renderMenu()
    const snacks = screen.getByRole('region', { name: 'Night snacks' })
    const names = ['Burnt custard tart', 'Olive oil & orange cake', 'Dark chocolate with sea salt']
    expect(within(snacks).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(names)
    // Nothing below the first screen is asked for before intent; the photographs' boxes are held open.
    expect(snacks.querySelector('img')).toBeNull()
    expect(snacks.querySelectorAll('.snack-photo')).toHaveLength(3)
    intent()
    for (const name of names) {
      const photo = within(snacks).getByRole('img', { name })
      expect(photo.getAttribute('src')).toMatch(/^\/media\/snack-[a-z-]+-1280\.webp$/)
      expect(photo).toHaveAttribute('width')
      expect(photo).toHaveAttribute('height')
      expect(photo).toHaveAttribute('loading', 'lazy')
    }
  })

  it('jumps from the counter to a drink’s section, and moves focus to its name', () => {
    const scrolled: Element[] = []
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this)
    }
    try {
      renderMenu()
      const counter = screen.getByRole('listbox', { name: 'Drinks on the counter' })
      fireEvent.keyDown(counter, { key: 'End' })
      fireEvent.keyDown(counter, { key: 'Enter' })
      expect(scrolled.at(-1)).toHaveAttribute('id', 'drink-three-oclock')
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 3, name: 'Three O’Clock' }))
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView
    }
  })

  it('adds to the order and shows what the order holds', () => {
    renderMenu()
    expect(screen.getAllByText('Nothing in your order yet.').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Add to order: Lantern' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add to order: Lantern' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add to order: Burnt custard tart' }))
    expect(screen.getAllByText(/Your order: 3 items, 11.60 crowns\./).length).toBeGreaterThan(0)
    for (const link of screen.getAllByRole('link', { name: 'See your order' })) expect(link).toHaveAttribute('href', '/order')
  })

  it('gives each drink its own turn, Last Tram the house cup’s crema, and the snacks none', () => {
    expect(DRINKS.map((drink) => drink.id)).toEqual([
      'last-tram',
      'fog-line',
      'lantern',
      'sodium',
      'night-ferry',
      'low-tide',
      'umbra',
      'wet-cobble',
      'three-oclock',
    ])
    expect(DRINKS[0]!.sequence).toBe('cup-crema')
    for (const drink of DRINKS.slice(1)) expect(drink.sequence).toBe(drink.id)
    for (const drink of DRINKS) expect(SEQUENCES[drink.sequence!]).toMatchObject({ frames: 60, loop: true })
    for (const snack of MENU.filter((item) => item.category === 'small-plates')) expect(snack.sequence).toBeUndefined()
  })

  it('asks for no drink frame before the visitor shows intent, so the heading stays the first screen’s largest paint', () => {
    const { container } = renderMenu()
    expect(container.querySelector('.bar img')).toBeNull()
    expect(container.querySelector('canvas')).toBeNull()
    expect(FakeImage.all).toHaveLength(0)
  })

  it('plays the drink on screen and its neighbours only, and lets the others’ frames go', () => {
    const { container } = renderMenu()
    intent()
    const asked = new Set<string>()
    for (const [progress, expected] of [
      [4.5, ['sodium', 'night-ferry', 'low-tide']],
      [0.2, ['cup-crema', 'fog-line']],
      [8.5, ['wet-cobble', 'three-oclock']],
    ] as const) {
      act(() => barProgress.set(progress))
      near(container)
      expect(new Set(loading.keys())).toEqual(new Set(expected))
      for (const id of requested()) asked.add(id)
      // Only those have a player; every other drink is its still alone.
      const playing = [...container.querySelectorAll('.bar section')].filter((section) => section.querySelector('figure'))
      expect(playing.map((section) => section.id)).toEqual(
        expected.map((id) => `drink-${id === 'cup-crema' ? 'last-tram' : id}`),
      )
      for (const drink of DRINKS) {
        const section = container.querySelector(`#drink-${drink.id}`)!
        expect(section.querySelector('img')).toHaveAttribute('src', frameUrl(drink.sequence!, 'd', 0))
      }
    }
    // Frames were asked for of those sequences alone.
    expect(asked).toEqual(new Set(['sodium', 'night-ferry', 'low-tide', 'cup-crema', 'fog-line', 'wet-cobble', 'three-oclock']))
  })

  it('turns a drink with its own buttons, named after it', () => {
    const { container } = renderMenu()
    intent()
    act(() => barProgress.set(1.5))
    const section = container.querySelector<HTMLElement>('#drink-fog-line')!
    expect(within(section).getByRole('button', { name: 'Turn Fog Line left' })).toBeInTheDocument()
    expect(within(section).getByRole('button', { name: 'Turn Fog Line right' })).toBeInTheDocument()
    // Its neighbours have their own.
    expect(screen.getByRole('button', { name: 'Turn Last Tram right' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn Lantern right' })).toBeInTheDocument()
  })

  it('draws no 3D: no scene host on the page', () => {
    const { container } = renderMenu()
    intent()
    near(container)
    expect(container.querySelector('[data-scene-host]')).toBeNull()
  })

  it('under reduced motion shows every drink as its still, follows no scroll and draws nothing', () => {
    setMatchMedia(REDUCED, true)
    const { container } = renderMenu()
    intent()
    near(container)
    expect(container.querySelector('canvas')).toBeNull()
    for (const drink of DRINKS) {
      const section = container.querySelector<HTMLElement>(`#drink-${drink.id}`)!
      expect(section.querySelector('img')).toHaveAttribute('src', frameUrl(drink.sequence!, 'd', 0))
      // Every drink can still be stepped round, by its buttons.
      expect(within(section).getByRole('button', { name: `Turn ${drink.name} right` })).toBeInTheDocument()
    }
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })
    flushFrames()
    expect(barProgress.get()).toBe(-1)
    expect(FakeImage.all).toHaveLength(0)
  })
})
