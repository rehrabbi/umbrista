import { act } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

/*
 * Stand-ins for what a frame sequence needs from the browser (src/sequence/FrameSequence.tsx):
 * images that load only when the test says so, a 2D context that draws nothing, and animation
 * frames that run only when the test flushes them. For the pages that play sequences.
 */

/** An image that loads only when the test says so. Square, like the drinks' turns. */
export class FakeImage {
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

let frames = new Map<number, FrameRequestCallback>()

/** Install the stand-ins before each test and put the real ones back after it. */
export function useFakeFrames(): void {
  const realImage = window.Image
  const realGetContext = HTMLCanvasElement.prototype.getContext

  beforeEach(() => {
    FakeImage.all = []
    window.Image = FakeImage as unknown as typeof Image
    const context = { drawImage: vi.fn(), clearRect: vi.fn() }
    HTMLCanvasElement.prototype.getContext = function getContext(contextId: string) {
      return contextId === '2d' ? context : null
    } as HTMLCanvasElement['getContext']
    frames = new Map()
    let next = 1
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      const handle = next++
      frames.set(handle, callback)
      return handle
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((handle) => {
      frames.delete(handle)
    })
  })

  afterEach(() => {
    window.Image = realImage
    HTMLCanvasElement.prototype.getContext = realGetContext
    vi.restoreAllMocks()
  })
}

/** Run the animation frames waiting now (not the ones they ask for). */
export function flushFrames(): void {
  act(() => {
    const waiting = [...frames.values()]
    frames.clear()
    for (const callback of waiting) callback(performance.now())
  })
}

/** Load every frame asked for, and every frame each arrival asks for in turn. */
export function loadAllFrames(): void {
  act(() => {
    for (let pending = FakeImage.all.find((image) => image.onload); pending; pending = FakeImage.all.find((image) => image.onload)) {
      pending.onload?.()
    }
  })
}
