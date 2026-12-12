import { afterEach, describe, expect, it, vi } from 'vitest'
import { easeTowards, lookFromPointer, lookFromTilt, startDepth } from './depth'

describe('the look', () => {
  it('runs from -1 to 1 across the screen, 0 in the middle', () => {
    expect(lookFromPointer(0, 0, 1000, 800)).toEqual({ x: -1, y: -1 })
    expect(lookFromPointer(500, 400, 1000, 800)).toEqual({ x: 0, y: 0 })
    expect(lookFromPointer(1000, 800, 1000, 800)).toEqual({ x: 1, y: 1 })
  })

  it('is still for a screen with no size', () => {
    expect(lookFromPointer(10, 10, 0, 0)).toEqual({ x: 0, y: 0 })
  })

  it('follows a phone tilted from how it was first held, up to a full look', () => {
    expect(lookFromTilt(0, 40, 40)).toEqual({ x: 0, y: 0 })
    expect(lookFromTilt(12.5, 52.5, 40)).toEqual({ x: 0.5, y: 0.5 })
    expect(lookFromTilt(-90, -40, 40)).toEqual({ x: -1, y: -1 })
    expect(lookFromTilt(null, 10, 40)).toEqual({ x: 0, y: 0 })
  })

  it('eases towards where it is going and settles there', () => {
    const next = easeTowards(0, 1)
    expect(next).toBeGreaterThan(0)
    expect(next).toBeLessThan(1)
    expect(easeTowards(0.9995, 1)).toBe(1)
  })
})

/** A browser whose reduced-motion preference is `reduced`, with a mouse. */
const media = (reduced: boolean) =>
  vi.fn((query: string) => ({
    matches: query.includes('reduce') ? reduced : query.includes('pointer: fine'),
    addEventListener() {},
    removeEventListener() {},
  }))

describe('startDepth', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('writes nothing with reduced motion', () => {
    vi.stubGlobal('matchMedia', media(true))
    const root = document.createElement('div')
    const stop = startDepth(root)
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' }))
    expect(root.style.getPropertyValue('--look-x')).toBe('')
    stop()
  })

  it('follows the mouse, and clears the look when stopped', () => {
    vi.stubGlobal('matchMedia', media(false))
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const root = document.createElement('div')
    const stop = startDepth(root)
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 0, clientY: 0, pointerType: 'mouse' }))
    frames.shift()?.(0)
    expect(Number(root.style.getPropertyValue('--look-x'))).toBeLessThan(0)
    stop()
    expect(root.style.getPropertyValue('--look-x')).toBe('')
  })
})
