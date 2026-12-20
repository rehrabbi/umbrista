import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DRINKS } from '../../shared/menu'
import { CartProvider } from '../cart/CartProvider'
import { CART_KEY } from '../cart/cartStore'
import { resetSceneGate } from '../scene/gate'
import { frameUrl } from '../sequence/plan'
import { FakeImage, flushFrames, loadAllFrames, useFakeFrames } from '../test/frames'
import { setIntersecting, useFakeIntersectionObserver } from '../test/intersection'
import { setMatchMedia } from '../test/setup'
import { clearToasts, getToasts } from '../ui/toast-store'
import { barProgress, barProgressAt, drinkTurnAt, liveDrinks } from './barProgress'
import { DrinkStage } from './DrinkStage'

const REDUCED = '(prefers-reduced-motion: reduce)'
const PHONE = '(max-width: 720px)'
const FOG_LINE = DRINKS[1]!

useFakeIntersectionObserver()
useFakeFrames()

beforeEach(() => {
  resetSceneGate()
  sessionStorage.clear()
  clearToasts()
})

afterEach(() => {
  barProgress.set(-1)
  resetSceneGate()
})

function renderStage(item = FOG_LINE, index = 1) {
  return render(
    <CartProvider>
      <DrinkStage item={item} index={index} />
    </CartProvider>,
  )
}

/** The visitor shows intent: pictures below the first screen may load. */
function intent() {
  act(() => {
    window.dispatchEvent(new Event('pointermove'))
  })
}

/** Intent, the drink's player near the screen, and every frame loaded and drawn. */
function play(container: HTMLElement): HTMLElement {
  intent()
  const figure = container.querySelector<HTMLElement>('figure.frame-sequence')!
  expect(figure).not.toBeNull()
  act(() => setIntersecting(figure, true))
  flushFrames()
  loadAllFrames()
  flushFrames()
  expect(figure).toHaveAttribute('data-live', 'ready')
  return figure
}

/** Move the bar to `progress` and draw. */
function scrollBar(progress: number) {
  act(() => barProgress.set(progress))
  flushFrames()
}

describe('DrinkStage', () => {
  it('has the drink’s name as a heading, and its notes and price as text', () => {
    renderStage()
    expect(screen.getByRole('heading', { level: 3, name: 'Fog Line' })).toBeInTheDocument()
    expect(screen.getByText(FOG_LINE.notes)).toBeInTheDocument()
    expect(screen.getByText('3.40')).toBeInTheDocument()
  })

  it('shows the three numbers of its coffee as text: grams in, for how long, how hot', () => {
    const { container } = renderStage()
    const card = container.querySelector('dl')!
    const terms = within(card)
      .getAllByRole('term')
      .map((term) => term.textContent)
    const figures = within(card)
      .getAllByRole('definition')
      .map((figure) => figure.textContent)
    expect(terms).toEqual(['Coffee in', 'Pulled for', 'Water at'])
    expect(figures).toEqual(['18 g', '27 s', '93 °C'])
  })

  it('lays its name behind it and takes on its night tone, for the eye only', () => {
    const { container } = renderStage()
    const section = container.querySelector<HTMLElement>('section')!
    expect(section.style.getPropertyValue('--tone')).toBe('#1d2633')
    const name = container.querySelector('.drink-room-name')!
    expect(name).toHaveTextContent('Fog Line')
    expect(name).toHaveAttribute('aria-hidden', 'true')
  })

  it('is its own section, reached by the drink’s anchor', () => {
    const { container } = renderStage()
    const section = container.querySelector('section')!
    expect(section).toHaveAttribute('id', 'drink-fog-line')
    expect(section).toHaveAccessibleName('Fog Line')
  })

  it('adds the drink to the order, and says so', () => {
    renderStage()
    fireEvent.click(screen.getByRole('button', { name: 'Add to order: Fog Line' }))
    expect(JSON.parse(sessionStorage.getItem(CART_KEY)!)).toEqual([
      { id: 'fog-line', itemId: 'fog-line', name: 'Fog Line', unitPrice: 340, qty: 1 },
    ])
    expect(getToasts().at(-1)).toMatchObject({ message: 'Fog Line is in your order.', kind: 'success' })
  })

  it('asks for no picture before the visitor shows intent', () => {
    const { container } = renderStage()
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('figure')).toBeNull()
  })

  it('plays its own turn sequence, its frame-0 still first and described', () => {
    const { container } = renderStage()
    intent()
    const figure = container.querySelector('figure.frame-sequence')!
    const still = within(figure as HTMLElement).getByRole('img', { name: /cortado in a ribbed glass/ })
    expect(still).toHaveAttribute('src', frameUrl('fog-line', 'd', 0))
    expect(still).toHaveAttribute('loading', 'lazy')
    // No boxed media: the edges fade into the page.
    expect(figure).toHaveAttribute('data-mask', 'soft')
  })

  it('plays the house cup’s crema turn for Last Tram', () => {
    const { container } = renderStage(DRINKS[0]!, 0)
    intent()
    expect(container.querySelector('figure img')).toHaveAttribute('src', frameUrl('cup-crema', 'd', 0))
  })

  it('names its turn buttons and its turning surface after the drink', () => {
    const { container } = renderStage()
    intent()
    expect(screen.getByRole('button', { name: 'Turn Fog Line left' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Turn Fog Line right' })).toBeInTheDocument()
    expect(container.querySelector('figure')).toHaveAccessibleName(
      'Fog Line: use the left and right arrow keys to turn',
    )
  })

  it('turns once round while its section crosses the screen, and Turn right turns it the way scrolling down does', () => {
    // A quarter of a section past the middle of the screen: an eighth of a turn past its front.
    act(() => barProgress.set(2))
    const { container } = renderStage()
    const figure = play(container)
    expect(figure).toHaveAttribute('data-frame', '45')
    // Scrolling on turns it to the right: the clip plays backwards (it turns to the left as it plays).
    scrollBar(2.2)
    expect(figure).toHaveAttribute('data-frame', '39')
    scrollBar(2)
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line right' }))
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '42')
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line left' }))
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line left' }))
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '48')
    // The arrow keys on the drink do the same.
    fireEvent.keyDown(figure, { key: 'ArrowRight' })
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '45')
  })

  it('faces the visitor when centred, and wraps round the seam: past the first frame to the last, and back', () => {
    // Its section centred on the screen: frame 0, the approved still.
    act(() => barProgress.set(1.5))
    const { container } = renderStage()
    const figure = play(container)
    expect(figure).toHaveAttribute('data-frame', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line right' }))
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '57')
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line left' }))
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line left' }))
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '3')
  })

  it('keeps its player while focus is in it, however far the bar moves, and lets it go when focus leaves', () => {
    act(() => barProgress.set(1.5))
    const { container } = render(
      <CartProvider>
        <button type="button">Elsewhere</button>
        <DrinkStage item={FOG_LINE} index={1} />
      </CartProvider>,
    )
    intent()
    const right = screen.getByRole('button', { name: 'Turn Fog Line right' })
    act(() => right.focus())
    // The visitor scrolls away with the keyboard: the drink is far, but focus is still on its button.
    act(() => barProgress.set(5.5))
    expect(container.querySelector('figure.frame-sequence')).not.toBeNull()
    expect(right).toBeInTheDocument()
    expect(document.activeElement).toBe(right)
    // Focus moves on: now the far drink's player goes.
    act(() => screen.getByRole('button', { name: 'Elsewhere' }).focus())
    expect(container.querySelector('figure')).toBeNull()
    expect(container.querySelector('img')).toHaveAttribute('src', frameUrl('fog-line', 'd', 0))
  })

  it('keeps a turn by hand when the drink goes far away and comes back', () => {
    act(() => barProgress.set(1.5))
    const { container } = renderStage()
    const figure = play(container)
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line right' }))
    flushFrames()
    expect(figure).toHaveAttribute('data-frame', '57')
    // Far away: its player and frames go.
    act(() => barProgress.set(5.5))
    expect(container.querySelector('figure')).toBeNull()
    // Back again: a new player, still turned as the visitor left it.
    act(() => barProgress.set(1.5))
    const again = container.querySelector<HTMLElement>('figure.frame-sequence')!
    act(() => setIntersecting(again, true))
    flushFrames()
    loadAllFrames()
    flushFrames()
    expect(again).toHaveAttribute('data-frame', '57')
  })

  it('far from the screen shows its frame-0 still alone, and plays only once it is near', () => {
    act(() => barProgress.set(5.5))
    const { container } = renderStage()
    intent()
    expect(container.querySelector('figure')).toBeNull()
    expect(container.querySelector('canvas')).toBeNull()
    const still = container.querySelector('img')!
    expect(still).toHaveAttribute('src', frameUrl('fog-line', 'd', 0))
    expect(still).toHaveAttribute('loading', 'lazy')
    expect(still).toHaveAttribute('width', '720')
    expect(still).toHaveAttribute('height', '720')
    expect(screen.queryByRole('button', { name: 'Turn Fog Line right' })).toBeNull()
    expect(FakeImage.all).toHaveLength(0)

    // The visitor scrolls up to it: it is the next drink, and its player mounts.
    act(() => barProgress.set(2.5))
    const figure = container.querySelector<HTMLElement>('figure.frame-sequence')!
    expect(figure).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Turn Fog Line right' })).toBeInTheDocument()
    // Near the screen, it asks for its frames.
    act(() => setIntersecting(figure, true))
    flushFrames()
    const asked = FakeImage.all.filter((image) => image.src.startsWith('/sequences/fog-line/'))
    expect(asked.length).toBeGreaterThan(0)
    // And away again: the player goes, and its frames with it (a released frame's source is
    // cleared, cancelling any still on its way).
    act(() => barProgress.set(6.5))
    expect(container.querySelector('figure')).toBeNull()
    for (const image of asked) expect(image.src).toBe('')
  })

  it('listens to the bar once for every drink, through the drink on screen', () => {
    const subscribe = vi.spyOn(barProgress, 'subscribe')
    render(
      <CartProvider>
        {DRINKS.slice(0, 4).map((drink, index) => (
          <DrinkStage key={drink.id} item={drink} index={index} />
        ))}
      </CartProvider>,
    )
    // One derived store for all of them, told only when another drink comes on screen.
    expect(subscribe).toHaveBeenCalledTimes(1)
  })

  it('uses the phone tier on a phone', () => {
    setMatchMedia(PHONE, true)
    act(() => barProgress.set(5.5))
    const { container } = renderStage()
    intent()
    expect(container.querySelector('img')).toHaveAttribute('src', frameUrl('fog-line', 'm', 0))
    expect(container.querySelector('img')).toHaveAttribute('width', '360')
  })

  it('under reduced motion shows its still, never follows the bar, and the buttons step the still', () => {
    setMatchMedia(REDUCED, true)
    const subscribe = vi.spyOn(barProgress, 'subscribe')
    // However far away the bar says it is: under reduced motion nothing follows the scroll.
    act(() => barProgress.set(5.5))
    const { container } = renderStage()
    intent()
    expect(subscribe).not.toHaveBeenCalled()
    expect(container.querySelector('canvas')).toBeNull()
    const still = () => container.querySelector('figure img')!
    expect(still()).toHaveAttribute('src', frameUrl('fog-line', 'd', 0))
    fireEvent.click(screen.getByRole('button', { name: 'Turn Fog Line right' }))
    expect(still()).toHaveAttribute('src', frameUrl('fog-line', 'd', 57))
    act(() => barProgress.set(1.5))
    expect(still()).toHaveAttribute('src', frameUrl('fog-line', 'd', 57))
    expect(FakeImage.all).toHaveLength(0)
    // The name and price are simply there: nothing rises.
    for (const kinetic of container.querySelectorAll('[data-kinetic]'))
      expect(kinetic).toHaveAttribute('data-state', 'shown')
  })
})

describe('the bar’s motion', () => {
  it('follows the scroll across the drinks’ sections, and on past the last as it leaves', () => {
    const tops = [1000, 1800, 2600]
    const heights = [800, 800, 800]
    expect(barProgressAt(0, tops, heights)).toBe(-1)
    expect(barProgressAt(600, tops, heights)).toBe(-0.5)
    expect(barProgressAt(1000, tops, heights)).toBe(0)
    expect(barProgressAt(1400, tops, heights)).toBe(0.5)
    expect(barProgressAt(2200, tops, heights)).toBe(1.5)
    expect(barProgressAt(3400, tops, heights)).toBe(3)
    expect(barProgressAt(3800, tops, heights)).toBe(3.5)
    expect(barProgressAt(9000, tops, heights)).toBe(4)
  })

  it('turns each drink once round while its section crosses the screen, its front to the visitor at the middle', () => {
    // Drink 2 arrives as the bar reaches 1.5, is centred at 2.5 and is gone by 3.5.
    expect(drinkTurnAt(1.5, 2)).toBe(0.5)
    expect(drinkTurnAt(2, 2)).toBe(0.75)
    expect(drinkTurnAt(2.5, 2)).toBe(0)
    expect(drinkTurnAt(3, 2)).toBe(0.25)
    expect(drinkTurnAt(3.5, 2)).toBe(0.5)
    // Half way round before it arrives and after it has gone.
    expect(drinkTurnAt(-1, 2)).toBe(0.5)
    expect(drinkTurnAt(9, 2)).toBe(0.5)
    expect(drinkTurnAt(Number.NaN, 2)).toBe(0)
  })

  it('plays the drink on screen and its neighbours only', () => {
    expect(liveDrinks(-1, 9)).toEqual([0, 1])
    expect(liveDrinks(0.5, 9)).toEqual([0, 1])
    expect(liveDrinks(4.5, 9)).toEqual([3, 4, 5])
    expect(liveDrinks(8.9, 9)).toEqual([7, 8])
    expect(liveDrinks(12, 9)).toEqual([7, 8])
  })
})
