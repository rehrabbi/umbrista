import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BEANS, METHODS, MILKS, ROASTS, brewPrice } from '../../shared/brew'
import { formatPrice, formatTotal } from '../../shared/money'
import { CartProvider } from '../cart/CartProvider'
import { CART_KEY, type CartLine } from '../cart/cartStore'
import { resetSceneGate } from '../scene/gate'
import type { CupSequence } from '../scene/cup/brewSurface'
import { frameUrl } from '../sequence/plan'
import { FakeImage, flushFrames, loadAllFrames, useFakeFrames } from '../test/frames'
import { setIntersecting, useFakeIntersectionObserver } from '../test/intersection'
import { setMatchMedia } from '../test/setup'
import { clearToasts, getToasts } from '../ui/toast-store'
import Brew, { CROSSFADE_MS, DRAWN_WAIT_MS } from './Brew'

const REDUCED = '(prefers-reduced-motion: reduce)'

useFakeIntersectionObserver()
useFakeFrames()

beforeEach(() => {
  resetSceneGate()
  sessionStorage.clear()
  clearToasts()
})

afterEach(() => {
  resetSceneGate()
})

function renderBrew() {
  return render(
    <MemoryRouter initialEntries={['/brew']}>
      <CartProvider>
        <Brew />
      </CartProvider>
    </MemoryRouter>,
  )
}

/** The visitor moves the pointer: the cup's frames may load. */
function intent() {
  act(() => {
    window.dispatchEvent(new Event('pointermove'))
  })
}

/** Lets timers (and a mutation observer's callback) run for `ms`. */
async function settle(ms = 0) {
  await act(() => new Promise((resolve) => setTimeout(resolve, ms)))
}

function choose(group: string, option: string) {
  const fieldset = screen.getByRole('group', { name: group })
  fireEvent.click(within(fieldset).getByRole('radio', { name: option }))
}

function liveRegions(container: HTMLElement) {
  return [...container.querySelectorAll('[aria-live]')]
}

/** The cups on the page, by sequence: one, or two while one fades into the other. */
function cups(container: HTMLElement): string[] {
  return [...container.querySelectorAll<HTMLElement>('[data-cup]')].map((layer) => layer.dataset.cup!)
}

function cup(container: HTMLElement, id: string): HTMLElement {
  const layer = container.querySelector<HTMLElement>(`[data-cup="${id}"]`)
  expect(layer).not.toBeNull()
  return layer!
}

/** Intent, the cup's player near the screen, and every frame loaded and drawn. */
function play(container: HTMLElement, id: CupSequence): HTMLElement {
  intent()
  const figure = cup(container, id).querySelector<HTMLElement>('figure.frame-sequence')!
  expect(figure).not.toBeNull()
  act(() => setIntersecting(figure, true))
  flushFrames()
  loadAllFrames()
  flushFrames()
  expect(figure).toHaveAttribute('data-live', 'ready')
  return figure
}

/** Lets a mutation observer's callback run: it is called once for everything one task changed. */
const delivered = () => new Promise((resolve) => setTimeout(resolve, 0))

function storedCart(): CartLine[] {
  return JSON.parse(sessionStorage.getItem(CART_KEY) ?? '[]') as CartLine[]
}

describe('Brew your own', () => {
  it('has one h1', () => {
    renderBrew()
    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent('Brew your own')
  })

  it('is a normal form: a fieldset with a legend and a radio group for each choice', () => {
    renderBrew()
    const form = screen.getByRole('form', { name: 'Brew your own drink' })
    const groups: [string, readonly { label: string }[]][] = [
      ['Beans', BEANS],
      ['Roast', ROASTS],
      ['Method', METHODS],
      ['Milk', MILKS],
    ]
    for (const [name, options] of groups) {
      const fieldset = within(form).getByRole('group', { name })
      expect(fieldset.tagName).toBe('FIELDSET')
      expect(fieldset.querySelector('legend')).toHaveTextContent(name)
      const radios = within(fieldset).getAllByRole('radio')
      expect(radios.map((radio) => radio.getAttribute('name'))).toEqual(options.map(() => radios[0]!.getAttribute('name')))
      expect(radios).toHaveLength(options.length)
      for (const option of options) expect(within(fieldset).getByRole('radio', { name: option.label })).toBeInTheDocument()
      // One choice is always made.
      expect(radios.filter((radio) => (radio as HTMLInputElement).checked)).toHaveLength(1)
    }
  })

  it('describes each option in words, tied to its radio, with what it adds to the price', () => {
    renderBrew()
    const sidamo = BEANS.find((bean) => bean.id === 'sidamo')!
    expect(screen.getByRole('radio', { name: 'Sidamo' })).toHaveAccessibleDescription(`${sidamo.note} +0.60`)
    const harbour = BEANS.find((bean) => bean.id === 'harbour')!
    expect(screen.getByRole('radio', { name: 'Harbour' })).toHaveAccessibleDescription(harbour.note)
  })

  it('shows each option’s surcharge as text, and nothing for the cheapest option of a choice', () => {
    renderBrew()
    const groups: [string, readonly { label: string; price: number }[]][] = [
      ['Beans', BEANS],
      ['Roast', ROASTS],
      ['Method', METHODS],
      ['Milk', MILKS],
    ]
    for (const [name, options] of groups) {
      const fieldset = screen.getByRole('group', { name })
      const base = Math.min(...options.map((option) => option.price))
      for (const option of options) {
        const row = within(fieldset).getByRole('radio', { name: option.label }).closest('.brew-option') as HTMLElement
        const surcharge = option.price - base
        if (surcharge > 0) expect(row).toHaveTextContent(`+${formatPrice(surcharge)}`)
        else expect(row.textContent).not.toMatch(/\+\d/)
      }
    }
    expect(within(screen.getByRole('group', { name: 'Method' })).getByText('+0.40')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Milk' })).getByText('+1.00')).toBeInTheDocument()
  })

  it('starts from the house espresso, priced as text', () => {
    const { container } = renderBrew()
    expect(screen.getByRole('radio', { name: 'Harbour' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Medium' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Espresso' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'No milk' })).toBeChecked()
    const [live] = liveRegions(container)
    expect(live).toHaveTextContent('Harbour espresso')
    // The total is a line of its own, beside "Add to order", and inside the live region.
    const price = within(live as HTMLElement).getByText(formatTotal(280))
    expect(price.tagName).toBe('P')
    expect(price.textContent).toBe('2.80 crowns')
  })

  it('offers an optional name of up to 60 characters', () => {
    renderBrew()
    const name = screen.getByRole('textbox', { name: /name/i })
    expect(name).not.toBeRequired()
    expect(name).toHaveAttribute('maxLength', '60')
  })

  it('describes the cup and its price in one polite, atomic live region, changed once per change of choice', async () => {
    const { container } = renderBrew()
    const regions = liveRegions(container)
    expect(regions).toHaveLength(1)
    const live = regions[0]!
    expect(live).toHaveAttribute('aria-live', 'polite')
    expect(live).toHaveAttribute('aria-atomic', 'true')

    // A mutation observer is called once for everything changed in one task: one batch is one
    // update of the region, which a screen reader says once (atomic: the whole region).
    const batches: string[] = []
    const observer = new MutationObserver(() => batches.push(live.textContent ?? ''))
    observer.observe(live, { subtree: true, childList: true, characterData: true })
    const before = live.textContent

    choose('Roast', 'Dark')
    await delivered()
    expect(batches).toHaveLength(1)
    expect(batches[0]).not.toBe(before)
    expect(live).toHaveTextContent('dark roast')

    choose('Milk', 'Oat milk')
    await delivered()
    expect(batches).toHaveLength(2)
    expect(live).toHaveTextContent('oat milk')
    expect(live).toHaveTextContent(formatTotal(brewPrice({ beans: 'harbour', roast: 'dark', method: 'espresso', milk: 'oat' })))

    // The same choice again, or a name, changes nothing in the cup: nothing is said.
    choose('Milk', 'Oat milk')
    fireEvent.change(screen.getByRole('textbox', { name: /name/i }), { target: { value: 'The long way home' } })
    await delivered()
    expect(batches).toHaveLength(2)
    observer.disconnect()
  })

  it('works before any frame has loaded: the choices, the description and the order', () => {
    const { container } = renderBrew()
    expect(container.querySelector('canvas')).toBeNull()
    expect(FakeImage.all).toHaveLength(0)

    choose('Method', 'Long black')
    expect(liveRegions(container)[0]).toHaveTextContent('Harbour long black')
    fireEvent.click(screen.getByRole('button', { name: /add to order/i }))
    expect(storedCart()).toHaveLength(1)
  })

  it('paints the crema cup’s front first, as a sized and described still, faded into the page', () => {
    const { container } = renderBrew()
    expect(cups(container)).toEqual(['cup-crema'])
    const figure = cup(container, 'cup-crema').querySelector<HTMLElement>('figure.frame-sequence')!
    const still = within(figure).getByRole('img', { name: /crema/i })
    expect(still).toHaveAttribute('src', frameUrl('cup-crema', 'd', 0))
    expect(still).toHaveAttribute('width', '720')
    expect(still).toHaveAttribute('height', '720')
    // No boxed media: the edges fade into the page.
    expect(figure).toHaveAttribute('data-mask', 'soft')
  })

  it('loads the cup’s frames only after the visitor shows intent', () => {
    const { container } = renderBrew()
    act(() => setIntersecting(container.querySelector('figure')!, true))
    flushFrames()
    expect(FakeImage.all).toHaveLength(0)
    const figure = play(container, 'cup-crema')
    expect(figure).toHaveAttribute('data-frame', '0')
    expect(FakeImage.all.length).toBeGreaterThan(0)
    for (const image of FakeImage.all) expect(image.src).toMatch(/^\/sequences\/cup-crema\/d\//)
  })

  it('names its turn buttons and its turning surface after the visitor’s cup', () => {
    const { container } = renderBrew()
    expect(screen.getByRole('button', { name: 'Turn your cup left' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn your cup right' })).toBeInTheDocument()
    expect(container.querySelector('figure')).toHaveAccessibleName('Your cup: use the left and right arrow keys to turn')
  })

  it('turns by hand from its front: Turn right turns it right, and it wraps round the seam', () => {
    const { container } = renderBrew()
    const figure = play(container, 'cup-crema')
    // The clips turn the cup to the left as they play: turning it right plays them backwards.
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup right' }))
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '57')
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup left' }))
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup left' }))
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '3')
    fireEvent.keyDown(figure, { key: 'ArrowRight' })
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '0')
  })

  it('shows the cup for each milk: the crema, a spot of foam blooming, the rosetta', async () => {
    const { container } = renderBrew()
    const shows = async (milk: string, id: CupSequence, alt: RegExp) => {
      choose('Milk', milk)
      await settle(CROSSFADE_MS + 50)
      expect(cups(container)).toEqual([id])
      expect(within(cup(container, id)).getByRole('img', { name: alt })).toHaveAttribute('src', frameUrl(id, 'd', 0))
    }
    await shows('A spot of foam', 'cup-bloom', /foam blooming/i)
    await shows('Whole milk', 'cup-rosetta', /rosetta/i)
    await shows('Oat milk', 'cup-rosetta', /rosetta/i)
    await shows('No milk', 'cup-crema', /crema/i)
  })

  it('moves the picture with the milk only: the beans, the roast and the method change the words and price', () => {
    const { container } = renderBrew()
    const before = liveRegions(container)[0]!.textContent
    choose('Beans', 'Decaf')
    choose('Roast', 'Dark')
    choose('Method', 'Lungo')
    expect(cups(container)).toEqual(['cup-crema'])
    expect(cup(container, 'cup-crema')).not.toHaveAttribute('data-leaving')
    expect(liveRegions(container)[0]!.textContent).not.toBe(before)
  })

  it('keeps the turn when the milk changes: the new cup comes in at the same frame, the old fading over it', async () => {
    const { container } = renderBrew()
    const first = play(container, 'cup-crema')
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup right' }))
    flushFrames()
    expect(first).toHaveAttribute('data-frame', '57')
    const asked = FakeImage.all.length

    choose('Milk', 'Whole milk')
    expect(cups(container)).toEqual(['cup-crema', 'cup-rosetta'])
    // The old cup stays on top, out of reach and unheard, until the new one has drawn.
    const old = cup(container, 'cup-crema')
    expect(old).toHaveAttribute('data-leaving')
    expect(old).toHaveAttribute('inert')
    expect(old).toHaveAttribute('aria-hidden', 'true')
    expect(old).not.toHaveAttribute('data-fading')
    expect(cup(container, 'cup-rosetta')).not.toHaveAttribute('data-leaving')
    expect(screen.getAllByRole('button', { name: 'Turn your cup right' })).toHaveLength(1)

    const next = play(container, 'cup-rosetta')
    expect(next).toHaveAttribute('data-frame', '57')
    // Its frames load nearest the angle the visitor left the cup at.
    expect(FakeImage.all[asked]!.src).toBe(frameUrl('cup-rosetta', 'd', 57))

    // Drawn: the old cup fades away, then goes, and its frames with it.
    await settle()
    expect(old).toHaveAttribute('data-fading')
    await settle(CROSSFADE_MS + 50)
    expect(cups(container)).toEqual(['cup-rosetta'])
    for (const image of FakeImage.all.slice(0, asked)) expect(image.src).toBe('')
    expect(next).toHaveAttribute('data-frame', '57')

    // The turn goes on from where it was.
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup right' }))
    flushFrames()
    expect(next).toHaveAttribute('data-frame', '54')
  })

  it('keeps the cup on screen leaving when the milk changes again before the new cup has drawn', async () => {
    const { container } = renderBrew()
    play(container, 'cup-crema')
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup right' }))
    flushFrames()

    // Arrowing down the milk radios passes through a spot of foam on the way to whole milk.
    choose('Milk', 'A spot of foam')
    expect(cups(container)).toEqual(['cup-crema', 'cup-bloom'])
    choose('Milk', 'Whole milk')
    // The turned crema cup is what the visitor sees: it stays, on top, and only the undrawn bloom goes.
    expect(cups(container)).toEqual(['cup-crema', 'cup-rosetta'])
    const old = cup(container, 'cup-crema')
    expect(old).toHaveAttribute('data-leaving')
    expect(old.querySelector('figure')).toHaveAttribute('data-frame', '57')
    await settle()
    expect(container.querySelector('[data-fading]')).toBeNull()

    const next = play(container, 'cup-rosetta')
    expect(next).toHaveAttribute('data-frame', '57')
    await settle()
    expect(old).toHaveAttribute('data-fading')
    await settle(CROSSFADE_MS + 50)
    expect(cups(container)).toEqual(['cup-rosetta'])
  })

  it('cancels the change when the visitor picks the cup on screen again before the new one has drawn', async () => {
    const { container } = renderBrew()
    const figure = play(container, 'cup-crema')
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup right' }))
    flushFrames()

    choose('Milk', 'A spot of foam')
    choose('Milk', 'No milk')
    // The same cup, never remounted, still turned; nothing waits and nothing fades.
    expect(cups(container)).toEqual(['cup-crema'])
    expect(cup(container, 'cup-crema')).not.toHaveAttribute('data-leaving')
    expect(cup(container, 'cup-crema').querySelector('figure')).toBe(figure)
    expect(figure).toHaveAttribute('data-frame', '57')
    await settle(DRAWN_WAIT_MS + CROSSFADE_MS + 50)
    expect(cups(container)).toEqual(['cup-crema'])
    expect(container.querySelector('[data-fading]')).toBeNull()
  })

  it('brings the fading cup straight back when the visitor picks it again mid-fade', async () => {
    const { container } = renderBrew()
    const figure = play(container, 'cup-crema')
    choose('Milk', 'A spot of foam')
    play(container, 'cup-bloom')
    await settle()
    expect(cup(container, 'cup-crema')).toHaveAttribute('data-fading')

    choose('Milk', 'No milk')
    expect(cups(container)).toEqual(['cup-crema'])
    expect(cup(container, 'cup-crema')).not.toHaveAttribute('data-fading')
    expect(cup(container, 'cup-crema').querySelector('figure')).toBe(figure)
  })

  it('fades anyway once it has waited DRAWN_WAIT_MS for a new cup whose frames do not come', async () => {
    const { container } = renderBrew()
    play(container, 'cup-crema')
    choose('Milk', 'A spot of foam')
    const old = cup(container, 'cup-crema')
    await settle(DRAWN_WAIT_MS - 200)
    expect(old).not.toHaveAttribute('data-fading')
    await settle(300)
    expect(old).toHaveAttribute('data-fading')
    await settle(CROSSFADE_MS + 50)
    expect(cups(container)).toEqual(['cup-bloom'])
  })

  it('leaves no timer behind when the page goes while a cup waits or fades', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      // While the old cup waits for the new one.
      const waiting = renderBrew()
      play(waiting.container, 'cup-crema')
      choose('Milk', 'A spot of foam')
      expect(vi.getTimerCount()).toBeGreaterThan(0)
      waiting.unmount()
      expect(vi.getTimerCount()).toBe(0)

      // While it fades.
      const fading = renderBrew()
      play(fading.container, 'cup-crema')
      choose('Milk', 'Whole milk')
      play(fading.container, 'cup-rosetta')
      await act(async () => {})
      expect(cup(fading.container, 'cup-crema')).toHaveAttribute('data-fading')
      expect(vi.getTimerCount()).toBeGreaterThan(0)
      fading.unmount()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('without intent (the gate closed, so no frame may load) fades to the new cup’s still at once', async () => {
    const { container } = renderBrew()
    choose('Milk', 'Whole milk')
    await settle()
    expect(cup(container, 'cup-crema')).toHaveAttribute('data-fading')
    await settle(CROSSFADE_MS + 50)
    expect(cups(container)).toEqual(['cup-rosetta'])
  })

  it('never holds more than two cups: a change during a fade drops the oldest, and picking it back stops the fade', async () => {
    const { container } = renderBrew()
    play(container, 'cup-crema')
    choose('Milk', 'A spot of foam')
    play(container, 'cup-bloom')
    await settle()
    expect(cup(container, 'cup-crema')).toHaveAttribute('data-fading')

    // The bloom has drawn and is coming in: now it is the one that leaves, and the crema goes at once.
    choose('Milk', 'Whole milk')
    expect(cups(container)).toEqual(['cup-bloom', 'cup-rosetta'])
    expect(cup(container, 'cup-bloom')).toHaveAttribute('data-leaving')
    expect(cup(container, 'cup-bloom')).not.toHaveAttribute('data-fading')

    // Back to the bloom before the rosetta has drawn: the bloom stays as it is, and the rosetta goes.
    choose('Milk', 'A spot of foam')
    expect(cups(container)).toEqual(['cup-bloom'])
    expect(cup(container, 'cup-bloom')).not.toHaveAttribute('data-leaving')
    await settle(DRAWN_WAIT_MS + CROSSFADE_MS + 50)
    expect(cups(container)).toEqual(['cup-bloom'])
  })

  it('fades over 0.4 s, and not at all under reduced motion', () => {
    const css = readFileSync('src/pages/Brew.css', 'utf8')
    expect(CROSSFADE_MS).toBe(400)
    expect(css).toMatch(/\.brew-layer\[data-leaving\] \{[^}]*transition: opacity 0\.4s/)
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
    expect(reduced).toMatch(/\.brew-layer\[data-leaving\] \{[^}]*transition: none/)
  })

  it('under reduced motion shows the still for the milk, stepped by its buttons, and swaps it at once', () => {
    setMatchMedia(REDUCED, true)
    const { container } = renderBrew()
    intent()
    expect(container.querySelector('canvas')).toBeNull()
    const still = () => container.querySelector('figure img')!
    expect(still()).toHaveAttribute('src', frameUrl('cup-crema', 'd', 0))
    fireEvent.click(screen.getByRole('button', { name: 'Turn your cup right' }))
    expect(still()).toHaveAttribute('src', frameUrl('cup-crema', 'd', 57))
    const before = still()

    choose('Milk', 'Whole milk')
    expect(cups(container)).toEqual(['cup-rosetta'])
    // The same picture, its source changed: the browser keeps the old still until the new one loads.
    expect(still()).toBe(before)
    expect(still()).toHaveAttribute('src', frameUrl('cup-rosetta', 'd', 57))
    expect(still()).toHaveAccessibleName(/rosetta/i)
    expect(FakeImage.all).toHaveLength(0)
  })

  it('adds a custom line with the choice to the order, and says so', () => {
    renderBrew()
    choose('Beans', 'Sidamo')
    choose('Roast', 'Light')
    choose('Method', 'Lungo')
    choose('Milk', 'A spot of foam')
    fireEvent.change(screen.getByRole('textbox', { name: /name/i }), { target: { value: '  The long way home ' } })
    fireEvent.click(screen.getByRole('button', { name: /add to order/i }))

    const choice = { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'spot' } as const
    const [line] = storedCart()
    expect(line).toMatchObject({
      itemId: 'custom',
      name: 'The long way home',
      options: { ...choice, name: 'The long way home' },
      unitPrice: brewPrice(choice),
      qty: 1,
    })
    expect(getToasts().map((toast) => toast.message)).toContain('The long way home is in your order.')
    expect(screen.getByRole('link', { name: /see your order/i })).toHaveAttribute('href', '/order')
  })

  it('names an unnamed drink from its choices, and counts the same drink twice as two', () => {
    renderBrew()
    choose('Milk', 'Whole milk')
    const add = screen.getByRole('button', { name: /add to order/i })
    fireEvent.click(add)
    fireEvent.click(add)
    const lines = storedCart()
    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatchObject({ itemId: 'custom', name: 'Harbour espresso with whole milk', qty: 2 })
    expect(lines[0]!.options).not.toHaveProperty('name')

    // Another drink is another line.
    choose('Roast', 'Dark')
    fireEvent.click(add)
    expect(storedCart()).toHaveLength(2)
  })
})
