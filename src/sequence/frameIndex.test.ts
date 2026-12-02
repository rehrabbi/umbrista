import { describe, expect, it } from 'vitest'
import { frameFor, loadOrder } from './frameIndex'

describe('frameFor', () => {
  it('maps progress onto the frames: a loop by its whole turn, a clip by its first to last frame', () => {
    expect(frameFor(0.5, 0, 60, true)).toBe(30)
    expect(frameFor(1, 0, 60, false)).toBe(59)
    expect(frameFor(0, 0, 60, false)).toBe(0)
    expect(frameFor(0.5, 0, 120, false)).toBe(60)
  })

  it('wraps a loop past either end, so a turn has no seam', () => {
    expect(frameFor(0, -1, 60, true)).toBe(59)
    expect(frameFor(0, 60, 60, true)).toBe(0)
    expect(frameFor(1, 0, 60, true)).toBe(0)
    expect(frameFor(0, 59, 60, true)).toBe(59)
    expect(frameFor(0, -61, 60, true)).toBe(59)
  })

  it('clamps a clip that does not loop', () => {
    expect(frameFor(0, -1, 60, false)).toBe(0)
    expect(frameFor(1, 5, 60, false)).toBe(59)
    expect(frameFor(-0.5, 0, 120, false)).toBe(0)
    expect(frameFor(2, 0, 120, false)).toBe(119)
  })

  it('adds the turn offset in frames and rounds to the nearest frame', () => {
    expect(frameFor(0.5, 3, 60, true)).toBe(33)
    expect(frameFor(0, 2.6, 60, true)).toBe(3)
    expect(frameFor(0, -0.4, 60, true)).toBe(0)
  })

  it('treats a missing progress or offset as zero', () => {
    expect(frameFor(NaN, 0, 60, true)).toBe(0)
    expect(frameFor(NaN, 0, 60, false)).toBe(0)
    expect(frameFor(0.5, NaN, 60, true)).toBe(30)
  })

  it('takes an endless progress to a clip’s end, and a loop’s first frame', () => {
    expect(frameFor(Infinity, 0, 60, false)).toBe(59)
    expect(frameFor(-Infinity, 0, 60, false)).toBe(0)
    expect(frameFor(Infinity, 0, 60, true)).toBe(0)
    expect(frameFor(-Infinity, 0, 60, true)).toBe(0)
  })

  it('every frame is reachable once round a turn, with none repeated or skipped', () => {
    const seen = Array.from({ length: 60 }, (_, i) => frameFor(0, i, 60, true))
    expect(seen).toEqual(Array.from({ length: 60 }, (_, i) => i))
  })
})

describe('loadOrder', () => {
  it('lists the nearest frames first, alternating forward and back', () => {
    const order = loadOrder(10, 60, true)
    expect(order.slice(0, 5)).toEqual([10, 11, 9, 12, 8])
    expect(order).toHaveLength(60)
    expect(new Set(order).size).toBe(60)
  })

  it('wraps round a loop: frame 59 is beside frame 0', () => {
    const order = loadOrder(0, 60, true)
    expect(order.slice(0, 3)).toEqual([0, 1, 59])
    expect(new Set(order).size).toBe(60)
  })

  it('does not wrap a clip: from its first frame it runs forward only', () => {
    const order = loadOrder(0, 120, false)
    expect(order).toEqual(Array.from({ length: 120 }, (_, i) => i))
  })

  it('from the last frame of a clip it runs backward, every frame once', () => {
    const order = loadOrder(119, 120, false)
    expect(order.slice(0, 3)).toEqual([119, 118, 117])
    expect(new Set(order).size).toBe(120)
  })

  it('brings an out-of-range current frame into range first', () => {
    expect(loadOrder(61, 60, true)[0]).toBe(1)
    expect(loadOrder(-1, 60, true)[0]).toBe(59)
    expect(loadOrder(500, 120, false)[0]).toBe(119)
  })
})
