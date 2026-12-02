import { afterEach, describe, expect, it, vi } from 'vitest'
import { journeyProgress } from '../../scene/journey/progress'
import { createStore } from '../../sequence/store'
import { heroAt, heroProgress, mapStore } from './heroProgress'

afterEach(() => {
  journeyProgress.set(0)
})

describe('heroAt', () => {
  it('runs the hero from the start of the cup chapter (1) to the end of the last cup (5)', () => {
    expect(heroAt(1)).toBe(0)
    expect(heroAt(2)).toBe(0.25)
    expect(heroAt(3)).toBe(0.5)
    expect(heroAt(4.5)).toBe(0.875)
    expect(heroAt(5)).toBe(1)
  })

  it('holds frame 0 through the craft film and the last frame past the end', () => {
    expect(heroAt(0)).toBe(0)
    expect(heroAt(0.6)).toBe(0)
    expect(heroAt(-3)).toBe(0)
    expect(heroAt(5.2)).toBe(1)
    expect(heroAt(Infinity)).toBe(1)
  })

  it('treats a missing progress as the start', () => {
    expect(heroAt(Number.NaN)).toBe(0)
  })
})

describe('mapStore', () => {
  it('reads the mapped value of its source', () => {
    const source = createStore(2)
    const doubled = mapStore(source, (value) => value * 2)
    expect(doubled.get()).toBe(4)
    source.set(5)
    expect(doubled.get()).toBe(10)
  })

  it('tells its listeners only when the mapped value changes', () => {
    const source = createStore(0)
    const sign = mapStore(source, Math.sign)
    const listener = vi.fn()
    sign.subscribe(listener)
    source.set(1)
    source.set(2)
    source.set(3)
    expect(listener).toHaveBeenCalledTimes(1)
    source.set(-1)
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('lets go of its source once nobody listens, and picks it up again', () => {
    const source = createStore(0)
    const subscribe = vi.spyOn(source, 'subscribe')
    const sign = mapStore(source, Math.sign)
    const first = vi.fn()
    const second = vi.fn()
    const stopFirst = sign.subscribe(first)
    const stopSecond = sign.subscribe(second)
    expect(subscribe).toHaveBeenCalledTimes(1)
    stopFirst()
    stopSecond()
    source.set(5)
    expect(first).not.toHaveBeenCalled()
    expect(second).not.toHaveBeenCalled()
    // Subscribing again starts from the value now (1), so going back to 0 is a change it reports.
    const third = vi.fn()
    sign.subscribe(third)
    expect(subscribe).toHaveBeenCalledTimes(2)
    source.set(0)
    expect(third).toHaveBeenCalledTimes(1)
  })
})

describe('heroProgress', () => {
  it('follows the journey, mapped onto the hero sequence', () => {
    const listener = vi.fn()
    const stop = heroProgress.subscribe(listener)
    journeyProgress.set(0.5)
    // Still in the craft film: the hero has not started, so nothing to redraw.
    expect(listener).not.toHaveBeenCalled()
    journeyProgress.set(3)
    expect(heroProgress.get()).toBe(0.5)
    expect(listener).toHaveBeenCalledTimes(1)
    journeyProgress.set(5)
    expect(heroProgress.get()).toBe(1)
    stop()
  })
})
