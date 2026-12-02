import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { resetSceneGate } from '../scene/gate'
import { setIntersecting, useFakeIntersectionObserver } from '../test/intersection'
import { changeMatchMedia, setMatchMedia } from '../test/setup'
import { FrameSequence, type FrameSequenceProps } from './FrameSequence'
import { frameUrl } from './plan'
import { createStore, type Store } from './store'
import { createTurn, INTENT_PX, turnStep, useTurn } from './useTurn'

const ALT = 'A cup of crema turning on the bar'
const REDUCED = '(prefers-reduced-motion: reduce)'
const PHONE = '(max-width: 720px)'
const LABELS = {
  left: 'Turn Crema left',
  right: 'Turn Crema right',
  surface: 'Crema: use the left and right arrow keys to turn',
}

/** An image that loads only when the test says so. Square, like the cup turns. */
class FakeImage {
  static all: FakeImage[] = []
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  decoding = 'auto'
  naturalWidth = 720
  naturalHeight = 720
  src = ''
  constructor() {
    FakeImage.all.push(this)
  }
}

interface FakeContext {
  drawImage: Mock
  clearRect: Mock
  fillRect: Mock
  fillStyle: string
}

const RealImage = window.Image
const realGetContext = HTMLCanvasElement.prototype.getContext
const realResizeObserver = window.ResizeObserver
let context: FakeContext
let frames: Map<number, FrameRequestCallback>
let resizeCallbacks: (() => void)[]

useFakeIntersectionObserver()

beforeEach(() => {
  resetSceneGate()
  FakeImage.all = []
  window.Image = FakeImage as unknown as typeof Image
  context = { drawImage: vi.fn(), clearRect: vi.fn(), fillRect: vi.fn(), fillStyle: '' }
  HTMLCanvasElement.prototype.getContext = function getContext(contextId: string) {
    return contextId === '2d' ? context : null
  } as HTMLCanvasElement['getContext']
  frames = new Map()
  let nextFrame = 1
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const handle = nextFrame++
    frames.set(handle, callback)
    return handle
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((handle) => {
    frames.delete(handle)
  })
  resizeCallbacks = []
  window.ResizeObserver = class {
    constructor(callback: () => void) {
      resizeCallbacks.push(callback)
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver
})

afterEach(() => {
  window.Image = RealImage
  HTMLCanvasElement.prototype.getContext = realGetContext
  window.ResizeObserver = realResizeObserver
  vi.restoreAllMocks()
  resetSceneGate()
})

/** Run the animation frames waiting now (not the ones they ask for). */
function flush(): void {
  act(() => {
    const waiting = [...frames.values()]
    frames.clear()
    for (const callback of waiting) callback(performance.now())
  })
}

/** The visitor's first sign of intent, which opens the gate. */
function intent(): void {
  act(() => {
    window.dispatchEvent(new Event('pointermove'))
  })
}

function imageFor(index: number, tier: 'd' | 'm' = 'd'): FakeImage {
  const url = frameUrl('cup-crema', tier, index)
  const image = FakeImage.all.findLast((candidate) => candidate.src === url)
  if (!image) throw new Error(`frame ${index} was never asked for`)
  return image
}

function loadFrame(index: number): FakeImage {
  const image = imageFor(index)
  act(() => image.onload?.())
  return image
}

/** Load every frame, as each is asked for. */
function loadAll(): void {
  act(() => {
    for (let pending = FakeImage.all.find((image) => image.onload); pending; pending = FakeImage.all.find((image) => image.onload)) {
      pending.onload?.()
    }
  })
}

/** Fail every frame still on its way, freeing the loader for others. */
function failPending(): void {
  act(() => {
    for (const image of FakeImage.all.filter((candidate) => candidate.onerror)) image.onerror?.()
  })
}

/** Wraps a store's subscribe so each subscription's stop function is a spy, in order. */
function watchSubscriptions(store: Store<number>): Mock[] {
  const subscribe = store.subscribe
  const stops: Mock[] = []
  vi.spyOn(store, 'subscribe').mockImplementation((listener) => {
    const stop = vi.fn(subscribe(listener))
    stops.push(stop)
    return stop
  })
  return stops
}

function lastDrawn(): unknown {
  return context.drawImage.mock.calls.at(-1)?.[0]
}

function renderSequence(props: Partial<FrameSequenceProps> = {}, progress: Store<number> = createStore(0)) {
  const view = render(<FrameSequence id="cup-crema" progress={progress} alt={ALT} {...props} />)
  const figure = view.container.querySelector('figure')!
  return { ...view, figure, progress }
}

/** A page's use of the player with a turn, as the menu will have it. */
function Turning({ progress }: { progress: Store<number> }) {
  const turn = useTurn({ count: 60, loop: true })
  return <FrameSequence id="cup-crema" progress={progress} alt={ALT} turn={turn} turnLabels={LABELS} />
}

function renderTurning() {
  const progress = createStore(0)
  const view = render(<Turning progress={progress} />)
  const figure = view.container.querySelector('figure')!
  intent()
  act(() => setIntersecting(figure, true))
  flush()
  loadAll()
  flush()
  return { ...view, figure, progress }
}

describe('FrameSequence', () => {
  it('first paints the frame-0 still, sized and described, with no canvas and no frames asked for', () => {
    const { container } = renderSequence()
    const still = screen.getByRole('img', { name: ALT })
    expect(still.tagName).toBe('IMG')
    expect(still).toHaveAttribute('src', frameUrl('cup-crema', 'd', 0))
    expect(still).toHaveAttribute('width', '720')
    expect(still).toHaveAttribute('height', '720')
    expect(container.querySelector('canvas')).toBeNull()
    expect(FakeImage.all).toHaveLength(0)
  })

  it('loads its still eagerly unless told it is below the fold', () => {
    const eager = renderSequence()
    expect(eager.container.querySelector('img')).toHaveAttribute('loading', 'eager')
    eager.unmount()
    const lazy = renderSequence({ loading: 'lazy' })
    expect(lazy.container.querySelector('img')).toHaveAttribute('loading', 'lazy')
  })

  it('uses the phone tier at 720 px wide or narrower', () => {
    setMatchMedia(PHONE, true)
    renderSequence()
    const still = screen.getByRole('img', { name: ALT })
    expect(still).toHaveAttribute('src', frameUrl('cup-crema', 'm', 0))
    expect(still).toHaveAttribute('width', '360')
  })

  it('after intent, mounts a labelled canvas and draws the frame for the store’s progress', () => {
    const progress = createStore(0.5)
    const { container, figure } = renderSequence({}, progress)
    intent()
    const canvas = container.querySelector('canvas')!
    expect(canvas).toHaveAttribute('role', 'img')
    expect(canvas).toHaveAttribute('aria-label', ALT)
    act(() => setIntersecting(figure, true))
    flush()
    expect(imageFor(30).src).toBe(frameUrl('cup-crema', 'd', 30))
    expect(figure).not.toHaveAttribute('data-live')
    const thirty = loadFrame(30)
    flush()
    expect(lastDrawn()).toBe(thirty)
    expect(figure).toHaveAttribute('data-frame', '30')
    expect(figure).toHaveAttribute('data-live', 'ready')
    // The still underneath stops repeating the description once the canvas has drawn.
    expect(container.querySelector('img')).toHaveAttribute('alt', '')
  })

  it('follows the store, drawing only when it changes', () => {
    const { figure, progress } = renderSequence()
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    loadAll()
    flush()
    expect(figure).toHaveAttribute('data-frame', '0')
    const draws = context.drawImage.mock.calls.length
    expect(frames.size).toBe(0)
    act(() => progress.set(0.25))
    flush()
    expect(figure).toHaveAttribute('data-frame', '15')
    expect(context.drawImage.mock.calls.length).toBe(draws + 1)
    // Nothing changed, so nothing waits for a frame: there is no idle loop.
    expect(frames.size).toBe(0)
  })

  it('on a fast flick keeps the nearest loaded frame, never a blank, and catches up as frames arrive', () => {
    const progress = createStore(0.5)
    const { figure } = renderSequence({}, progress)
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    const thirty = loadFrame(30)
    flush()
    const draws = context.drawImage.mock.calls.length
    const clears = context.clearRect.mock.calls.length
    act(() => progress.set(0.25))
    flush()
    // Frame 15 has not arrived: frame 30 stays, and the canvas is not cleared.
    expect(figure).toHaveAttribute('data-frame', '30')
    expect(context.drawImage.mock.calls.length).toBe(draws)
    expect(context.clearRect.mock.calls.length).toBe(clears)
    failPending()
    const fifteen = loadFrame(15)
    flush()
    expect(lastDrawn()).toBe(fifteen)
    expect(lastDrawn()).not.toBe(thirty)
    expect(figure).toHaveAttribute('data-frame', '15')
  })

  it('redraws at a new size, at no more than twice the CSS pixels', () => {
    vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(3)
    const rect = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect')
    rect.mockReturnValue({ width: 300, height: 300 } as DOMRect)
    const { container, figure } = renderSequence()
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    const zero = loadFrame(0)
    flush()
    const canvas = container.querySelector('canvas')!
    expect(canvas.width).toBe(600)
    expect(canvas.height).toBe(600)
    const draws = context.drawImage.mock.calls.length
    rect.mockReturnValue({ width: 400, height: 400 } as DOMRect)
    act(() => {
      for (const callback of resizeCallbacks) callback()
    })
    flush()
    expect(canvas.width).toBe(800)
    expect(context.drawImage.mock.calls.length).toBe(draws + 1)
    expect(lastDrawn()).toBe(zero)
  })

  it('redraws each time the pixel ratio changes, not only the first', () => {
    const ratio = vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(1)
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 300, height: 300 } as DOMRect)
    const { container, figure } = renderSequence()
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    loadFrame(0)
    flush()
    const canvas = container.querySelector('canvas')!
    expect(canvas.width).toBe(300)
    // Dragged to a denser screen: the 1x query stops matching.
    ratio.mockReturnValue(2)
    act(() => changeMatchMedia('(resolution: 1dppx)', false))
    flush()
    expect(canvas.width).toBe(600)
    // And back again: the watch follows the 2x query now.
    ratio.mockReturnValue(1.5)
    act(() => changeMatchMedia('(resolution: 2dppx)', false))
    flush()
    expect(canvas.width).toBe(450)
  })

  it('cover crops the frame to fill; contain letterboxes it, leaving the bars clear for the page navy', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 300 } as DOMRect)
    const cover = renderSequence()
    intent()
    act(() => setIntersecting(cover.figure, true))
    flush()
    const image = loadFrame(0)
    flush()
    expect(context.drawImage).toHaveBeenLastCalledWith(image, 0, -150, 600, 600)
    cover.unmount()

    context.clearRect.mockClear()
    const contain = renderSequence({ fit: 'contain' })
    act(() => setIntersecting(contain.figure, true))
    flush()
    const again = loadFrame(0)
    flush()
    // The bars are cleared, not painted: the box's CSS background (the page navy) shows through,
    // so a theme switch can never leave a box of the old colour.
    expect(context.clearRect).toHaveBeenCalledWith(0, 0, 600, 300)
    expect(context.fillRect).not.toHaveBeenCalled()
    expect(contain.figure).toHaveAttribute('data-fit', 'contain')
    expect(context.drawImage).toHaveBeenLastCalledWith(again, 150, 0, 300, 300)
  })

  it('starts clean when it is given another sequence: no old frame, not ready, a fresh canvas', () => {
    const progress = createStore(0.5)
    const { container, figure, rerender } = renderSequence({}, progress)
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    loadFrame(30)
    flush()
    const before = container.querySelector('canvas')!
    expect(figure).toHaveAttribute('data-live', 'ready')
    rerender(<FrameSequence id="lantern" progress={progress} alt="A lantern" />)
    const after = container.querySelector('canvas')!
    expect(after).not.toBe(before)
    expect(figure).not.toHaveAttribute('data-frame')
    expect(figure).not.toHaveAttribute('data-live')
    expect(container.querySelector('img')).toHaveAttribute('alt', 'A lantern')
    expect(container.querySelector('img')).toHaveAttribute('src', frameUrl('lantern', 'd', 0))
    act(() => setIntersecting(figure, true))
    flush()
    const lantern = FakeImage.all.findLast((image) => image.src === frameUrl('lantern', 'd', 30))!
    act(() => lantern.onload?.())
    flush()
    expect(lastDrawn()).toBe(lantern)
    expect(figure).toHaveAttribute('data-frame', '30')
    expect(figure).toHaveAttribute('data-live', 'ready')
  })

  it('starts clean when the viewport crosses into the phone tier', () => {
    const { container, figure } = renderSequence()
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    loadFrame(0)
    flush()
    const before = container.querySelector('canvas')!
    act(() => changeMatchMedia(PHONE, true))
    expect(container.querySelector('canvas')).not.toBe(before)
    expect(figure).not.toHaveAttribute('data-frame')
    expect(figure).not.toHaveAttribute('data-live')
    act(() => setIntersecting(figure, true))
    flush()
    const phone = imageFor(0, 'm')
    act(() => phone.onload?.())
    flush()
    expect(lastDrawn()).toBe(phone)
    expect(figure).toHaveAttribute('data-live', 'ready')
  })

  it('lets go of its frames when far off screen, and loads them again on return', () => {
    const progress = createStore(0)
    const stops = watchSubscriptions(progress)
    const { figure } = renderSequence({}, progress)
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    loadFrame(0)
    flush()
    const onTheirWay = FakeImage.all.filter((image) => image.onload)
    expect(onTheirWay.length).toBeGreaterThan(0)
    act(() => setIntersecting(figure, false))
    expect(onTheirWay.every((image) => image.onload === null)).toBe(true)
    // The canvas's own pixels go too; the still underneath shows instead.
    const canvas = figure.querySelector('canvas')!
    expect(canvas.width).toBe(0)
    expect(canvas.height).toBe(0)
    expect(figure).not.toHaveAttribute('data-frame')
    // Far away it no longer follows the store.
    expect(stops).toHaveLength(1)
    expect(stops[0]).toHaveBeenCalledTimes(1)
    act(() => progress.set(0.5))
    expect(frames.size).toBe(0)
    const asked = FakeImage.all.length
    act(() => setIntersecting(figure, true))
    flush()
    expect(FakeImage.all.length).toBeGreaterThan(asked)
    const thirty = loadFrame(30)
    flush()
    expect(lastDrawn()).toBe(thirty)
    expect(figure).toHaveAttribute('data-frame', '30')
    expect(canvas.width).toBeGreaterThan(0)
  })

  it('on unmount lets go of everything it watched', () => {
    const disconnect = vi.spyOn(window.IntersectionObserver.prototype, 'disconnect')
    const realMatchMedia = window.matchMedia
    const added: unknown[] = []
    const removed: unknown[] = []
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
      const list = realMatchMedia(query)
      if (!query.startsWith('(resolution')) return list
      const add = list.addEventListener.bind(list)
      const remove = list.removeEventListener.bind(list)
      list.addEventListener = ((type: string, listener: EventListener) => {
        added.push(listener)
        add(type, listener)
      }) as MediaQueryList['addEventListener']
      list.removeEventListener = ((type: string, listener: EventListener) => {
        removed.push(listener)
        remove(type, listener)
      }) as MediaQueryList['removeEventListener']
      return list
    })
    const progress = createStore(0)
    const offset = createStore(0)
    const progressStops = watchSubscriptions(progress)
    const offsetStops = watchSubscriptions(offset)
    const turn = createTurn(offset, { count: 60, loop: true })
    const { figure, unmount } = renderSequence({ turn, turnLabels: LABELS }, progress)
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    loadFrame(0)
    flush()
    expect(progressStops).toHaveLength(1)
    expect(offsetStops).toHaveLength(1)
    expect(added.length).toBeGreaterThan(0)
    const before = disconnect.mock.calls.length
    unmount()
    expect(progressStops[0]).toHaveBeenCalledTimes(1)
    expect(offsetStops[0]).toHaveBeenCalledTimes(1)
    expect(disconnect.mock.calls.length).toBeGreaterThan(before)
    expect(removed).toEqual(added)
    expect(frames.size).toBe(0)
  })

  it('under reduced motion shows only the still and never follows the store', () => {
    setMatchMedia(REDUCED, true)
    const progress = createStore(0)
    const subscribe = vi.spyOn(progress, 'subscribe')
    const { container, figure } = renderSequence({}, progress)
    intent()
    act(() => setIntersecting(figure, true))
    flush()
    act(() => progress.set(0.5))
    flush()
    const still = screen.getByRole('img', { name: ALT })
    expect(still.tagName).toBe('IMG')
    expect(still).toHaveAttribute('src', frameUrl('cup-crema', 'd', 0))
    expect(container.querySelector('canvas')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(subscribe).not.toHaveBeenCalled()
    expect(FakeImage.all).toHaveLength(0)
  })

  it('under reduced motion, a turn the visitor asks for swaps the still: buttons and keys, no drag', () => {
    setMatchMedia(REDUCED, true)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 600 } as DOMRect)
    const progress = createStore(0.5)
    const subscribe = vi.spyOn(progress, 'subscribe')
    const { container } = render(<Turning progress={progress} />)
    intent()
    const figure = screen.getByRole('figure', { name: LABELS.surface })
    act(() => setIntersecting(figure, true))
    const still = () => container.querySelector('img')!
    // Scroll progress plays no part: the still starts at frame 0.
    expect(still()).toHaveAttribute('src', frameUrl('cup-crema', 'd', 0))
    expect(still()).toHaveAttribute('alt', ALT)
    fireEvent.keyDown(figure, { key: 'ArrowRight' })
    expect(still()).toHaveAttribute('src', frameUrl('cup-crema', 'd', 3))
    fireEvent.click(screen.getByRole('button', { name: LABELS.left }))
    fireEvent.click(screen.getByRole('button', { name: LABELS.left }))
    expect(still()).toHaveAttribute('src', frameUrl('cup-crema', 'd', 57))
    // A drag is motion the visitor did not ask for step by step: it does nothing.
    const touch = { pointerId: 7, pointerType: 'touch', isPrimary: true }
    fireEvent.pointerDown(still(), { ...touch, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(still(), { ...touch, clientX: 300, clientY: 100 })
    fireEvent.pointerUp(still(), { ...touch, clientX: 300, clientY: 100 })
    expect(still()).toHaveAttribute('src', frameUrl('cup-crema', 'd', 57))
    expect(figure).not.toHaveClass('frame-sequence--turns')
    expect(container.querySelector('canvas')).toBeNull()
    expect(subscribe).not.toHaveBeenCalled()
    expect(FakeImage.all).toHaveLength(0)
    expect(frames.size).toBe(0)
  })

  it('renders no turn buttons and takes no focus without a turn', () => {
    const { figure } = renderSequence()
    expect(screen.queryByRole('button')).toBeNull()
    expect(figure).not.toHaveAttribute('tabindex')
    expect(figure).not.toHaveAttribute('aria-label')
    expect(figure).not.toHaveAttribute('aria-keyshortcuts')
  })

  it('names the focusable figure when it turns, and says which keys turn it', () => {
    const { figure } = renderTurning()
    expect(screen.getByRole('figure', { name: LABELS.surface })).toBe(figure)
    expect(figure).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight')
  })

  it('turns with the arrow keys while focused, wrapping at the seam', () => {
    const { figure } = renderTurning()
    const step = turnStep(60)
    expect(step).toBe(3)
    expect(figure).toHaveAttribute('tabindex', '0')
    expect(figure).toHaveAttribute('data-frame', '0')
    fireEvent.keyDown(figure, { key: 'ArrowRight' })
    flush()
    expect(figure).toHaveAttribute('data-frame', String(step))
    fireEvent.keyDown(figure, { key: 'ArrowLeft' })
    fireEvent.keyDown(figure, { key: 'ArrowLeft' })
    flush()
    expect(figure).toHaveAttribute('data-frame', String(60 - step))
  })

  it('turns with its labelled buttons', () => {
    const { figure } = renderTurning()
    fireEvent.click(screen.getByRole('button', { name: LABELS.right }))
    flush()
    expect(figure).toHaveAttribute('data-frame', '3')
    fireEvent.click(screen.getByRole('button', { name: LABELS.left }))
    fireEvent.click(screen.getByRole('button', { name: LABELS.left }))
    flush()
    expect(figure).toHaveAttribute('data-frame', '57')
  })

  describe('dragging', () => {
    const touch = { pointerId: 7, pointerType: 'touch', isPrimary: true }
    const mouse = { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 }
    const real = {
      set: Element.prototype.setPointerCapture,
      release: Element.prototype.releasePointerCapture,
      has: Element.prototype.hasPointerCapture,
    }
    let captured: Set<number>

    beforeEach(() => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 600 } as DOMRect)
      captured = new Set()
      Element.prototype.setPointerCapture = vi.fn((id: number) => void captured.add(id))
      Element.prototype.releasePointerCapture = vi.fn((id: number) => void captured.delete(id))
      Element.prototype.hasPointerCapture = (id: number) => captured.has(id)
    })

    afterEach(() => {
      Element.prototype.setPointerCapture = real.set
      Element.prototype.releasePointerCapture = real.release
      Element.prototype.hasPointerCapture = real.has
    })

    it(`does nothing for a sideways drag under ${INTENT_PX} px`, () => {
      const { figure, container } = renderTurning()
      const canvas = container.querySelector('canvas')!
      fireEvent.pointerDown(canvas, { ...touch, clientX: 100, clientY: 100 })
      fireEvent.pointerMove(canvas, { ...touch, clientX: 100 + INTENT_PX - 1, clientY: 100 })
      flush()
      expect(figure).toHaveAttribute('data-frame', '0')
      expect(Element.prototype.setPointerCapture).not.toHaveBeenCalled()
      fireEvent.pointerUp(canvas, { ...touch, clientX: 105, clientY: 100 })
    })

    it('past the intent, captures the pointer and turns a whole turn across its width', () => {
      const { figure, container } = renderTurning()
      const canvas = container.querySelector('canvas')!
      fireEvent.pointerDown(canvas, { ...touch, clientX: 100, clientY: 100 })
      fireEvent.pointerMove(canvas, { ...touch, clientX: 160, clientY: 102 })
      flush()
      // 60 px of a 600 px width is a tenth of a turn: 6 of 60 frames.
      expect(figure).toHaveAttribute('data-frame', '6')
      expect(Element.prototype.setPointerCapture).toHaveBeenCalledWith(7)
      fireEvent.pointerMove(canvas, { ...touch, clientX: 40, clientY: 102 })
      flush()
      expect(figure).toHaveAttribute('data-frame', '54')
      fireEvent.pointerUp(canvas, { ...touch, clientX: 40, clientY: 102 })
      expect(Element.prototype.releasePointerCapture).toHaveBeenCalledWith(7)
      expect(captured.size).toBe(0)
      // After the drag the keys carry on from where it left off.
      fireEvent.keyDown(figure, { key: 'ArrowRight' })
      flush()
      expect(figure).toHaveAttribute('data-frame', '57')
    })

    it('lets go of the pointer when the touch is cancelled', () => {
      const { container } = renderTurning()
      const canvas = container.querySelector('canvas')!
      fireEvent.pointerDown(canvas, { ...touch, clientX: 100, clientY: 100 })
      fireEvent.pointerMove(canvas, { ...touch, clientX: 160, clientY: 100 })
      expect(captured.has(7)).toBe(true)
      fireEvent.pointerCancel(canvas, { ...touch, clientX: 160, clientY: 100 })
      expect(captured.size).toBe(0)
    })

    it('ignores a mouse that moves with no button held', () => {
      const { figure, container } = renderTurning()
      const canvas = container.querySelector('canvas')!
      fireEvent.pointerDown(canvas, { ...mouse, clientX: 100, clientY: 100 })
      fireEvent.pointerMove(canvas, { ...mouse, buttons: 0, clientX: 160, clientY: 100 })
      flush()
      expect(figure).toHaveAttribute('data-frame', '0')
      // The drag is over: a later held move does not pick it up again.
      fireEvent.pointerMove(canvas, { ...mouse, clientX: 220, clientY: 100 })
      flush()
      expect(figure).toHaveAttribute('data-frame', '0')
    })

    it('turns with a mouse dragged with its button held', () => {
      const { figure, container } = renderTurning()
      const canvas = container.querySelector('canvas')!
      fireEvent.pointerDown(canvas, { ...mouse, clientX: 100, clientY: 100 })
      fireEvent.pointerMove(canvas, { ...mouse, clientX: 160, clientY: 100 })
      flush()
      expect(figure).toHaveAttribute('data-frame', '6')
    })

    it('leaves a vertical swipe to the page for the rest of the touch', () => {
      const { figure, container } = renderTurning()
      const canvas = container.querySelector('canvas')!
      fireEvent.pointerDown(canvas, { ...touch, clientX: 100, clientY: 100 })
      fireEvent.pointerMove(canvas, { ...touch, clientX: 103, clientY: 130 })
      fireEvent.pointerMove(canvas, { ...touch, clientX: 200, clientY: 130 })
      flush()
      expect(figure).toHaveAttribute('data-frame', '0')
      expect(Element.prototype.setPointerCapture).not.toHaveBeenCalled()
    })
  })
})
