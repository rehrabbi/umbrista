import { describe, expect, it } from 'vitest'
import { WORLDS, worldWeight } from './world'

describe('the worlds around the cup', () => {
  it('are the pour at dusk and the rosetta in the rain, at their chapters\' middles', () => {
    expect(WORLDS).toEqual([
      { id: 'dusk', still: 'street-dusk', middle: 2.5 },
      { id: 'window', still: 'rain-window', middle: 3.5 },
    ])
  })

  it('shows a world fully at its middle and not at all a chapter away', () => {
    expect(worldWeight(2.5, 2.5)).toBe(1)
    expect(worldWeight(1.5, 2.5)).toBe(0)
    expect(worldWeight(3.5, 2.5)).toBe(0)
  })

  it('eases in and out, the same either side', () => {
    const before = worldWeight(2.1, 2.5)
    expect(before).toBeGreaterThan(0)
    expect(before).toBeLessThan(1)
    expect(worldWeight(2.9, 2.5)).toBeCloseTo(before, 10)
  })

  it('shows nothing for a journey that is not a number', () => {
    expect(worldWeight(Number.NaN, 2.5)).toBe(0)
  })
})
