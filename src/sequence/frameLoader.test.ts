import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFrameLoader } from './frameLoader'
import { frameUrl } from './plan'

/** An image that only loads (or fails) when the test says so. */
class FakeImage {
  static all: FakeImage[] = []
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  decoding = 'auto'
  #src = ''
  constructor() {
    FakeImage.all.push(this)
  }
  get src() {
    return this.#src
  }
  set src(value: string) {
    this.#src = value
  }
}

const RealImage = window.Image

beforeEach(() => {
  FakeImage.all = []
  window.Image = FakeImage as unknown as typeof Image
})

afterEach(() => {
  window.Image = RealImage
})

/** Every frame index asked for so far, in the order asked. */
function requested(): number[] {
  return FakeImage.all.map((image) => Number(/f(\d{3})\.webp$/.exec(image.src)?.[1]) - 1)
}

function imageFor(index: number): FakeImage {
  const image = FakeImage.all.findLast((candidate) => candidate.src === frameUrl('cup-crema', 'd', index))
  if (!image) throw new Error(`frame ${index} was never asked for`)
  return image
}

function load(index: number): FakeImage {
  const image = imageFor(index)
  image.onload?.()
  return image
}

describe('createFrameLoader', () => {
  it('asks for nothing until a frame is wanted', () => {
    createFrameLoader('cup-crema', 'd')
    expect(FakeImage.all).toHaveLength(0)
  })

  it('asks for the wanted frame and its nearest neighbours first, a few at a time', () => {
    const loader = createFrameLoader('cup-crema', 'd')
    loader.want(10)
    expect(requested().slice(0, 4)).toEqual([10, 11, 9, 12])
    const firstBatch = requested().length
    expect(firstBatch).toBeGreaterThan(1)
    expect(firstBatch).toBeLessThan(60)
    // Each arrival frees a slot for the next nearest.
    load(10)
    expect(requested()).toHaveLength(firstBatch + 1)
    expect(requested().at(-1)).toBe([10, 11, 9, 12, 8, 13, 7, 14, 6][firstBatch])
  })

  it('serves its tier of the sequence', () => {
    const loader = createFrameLoader('hero', 'm')
    loader.want(0)
    expect(FakeImage.all[0]?.src).toBe(frameUrl('hero', 'm', 0))
  })

  it('in time loads every frame exactly once', () => {
    const loader = createFrameLoader('cup-crema', 'd')
    loader.want(30)
    for (let i = 0; i < 60; i += 1) {
      const pending = FakeImage.all.find((image) => image.onload)
      pending?.onload?.()
    }
    expect(requested()).toHaveLength(60)
    expect(new Set(requested()).size).toBe(60)
  })

  it('moves on to the frames nearest a newly wanted frame', () => {
    const loader = createFrameLoader('cup-crema', 'd')
    loader.want(10)
    const before = requested().length
    loader.want(40)
    // The slots are full; the next one freed goes to frame 40, not to frame 10's neighbours.
    load(10)
    expect(requested().slice(before)).toEqual([40])
    load(11)
    expect(requested().slice(before)).toEqual([40, 41])
  })

  it('returns the nearest loaded frame, or null when none has loaded', () => {
    const onLoad = vi.fn()
    const loader = createFrameLoader('cup-crema', 'd', { onLoad })
    loader.want(10)
    expect(loader.nearest(10)).toBeNull()
    expect(loader.nearestIndex(10)).toBe(-1)
    const twelve = load(12)
    expect(onLoad).toHaveBeenCalledWith(12)
    expect(loader.nearest(10)).toBe(twelve)
    expect(loader.nearest(30)).toBe(twelve)
    const ten = load(10)
    expect(loader.nearest(10)).toBe(ten)
    // A tie goes forward, the way the frames load.
    expect(loader.nearest(11)).toBe(twelve)
    expect(loader.nearest(9)).toBe(ten)
    expect(loader.nearestIndex(12)).toBe(12)
  })

  it('finds a loop’s nearest frame across its seam', () => {
    const loader = createFrameLoader('cup-crema', 'd')
    loader.want(0)
    load(0)
    loader.want(52)
    // The frames still on their way from frame 0's side fail, twice (each is retried once), so
    // only frames 0 and 52 load.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      for (const image of FakeImage.all.filter((candidate) => candidate.onerror)) image.onerror?.()
    }
    load(52)
    // Frame 58 is two steps from frame 0 round the seam, and six from frame 52.
    expect(loader.nearestIndex(58)).toBe(0)
    expect(loader.nearestIndex(55)).toBe(52)
  })

  it('retries a frame that failed once, then skips it', () => {
    const loader = createFrameLoader('cup-crema', 'd')
    loader.want(10)
    const first = imageFor(10)
    first.onerror?.()
    const retry = imageFor(10)
    expect(retry).not.toBe(first)
    retry.onerror?.()
    expect(requested().filter((index) => index === 10)).toHaveLength(2)
    load(11)
    expect(loader.nearestIndex(10)).toBe(11)
  })

  it('a frame that loads on its retry is drawn', () => {
    const loader = createFrameLoader('cup-crema', 'd')
    loader.want(10)
    imageFor(10).onerror?.()
    const retry = load(10)
    expect(loader.nearest(10)).toBe(retry)
  })

  it('release drops every frame and ignores the loads still on their way', () => {
    const onLoad = vi.fn()
    const loader = createFrameLoader('cup-crema', 'd', { onLoad })
    loader.want(10)
    load(10)
    const late = imageFor(11)
    loader.release()
    expect(loader.nearest(10)).toBeNull()
    expect(late.onload).toBeNull()
    // Emptying its source cancels the fetch still on its way.
    expect(late.src).toBe('')
    onLoad.mockClear()
    expect(() => late.onload?.()).not.toThrow()
    expect(onLoad).not.toHaveBeenCalled()
  })

  it('after a release, wanting a frame loads it again', () => {
    const loader = createFrameLoader('cup-crema', 'd')
    loader.want(10)
    load(10)
    loader.release()
    const before = FakeImage.all.length
    loader.want(10)
    expect(FakeImage.all.length).toBeGreaterThan(before)
    expect(FakeImage.all[before]?.src).toBe(frameUrl('cup-crema', 'd', 10))
    const again = FakeImage.all[before]!
    again.onload?.()
    expect(loader.nearest(10)).toBe(again)
  })
})
