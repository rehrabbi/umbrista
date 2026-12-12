import { describe, expect, it } from 'vitest'
import { mixFor, nextGap } from './nightSound'

describe('the mix', () => {
  it('follows the page: rain on Story, the tram on Visit, the machine on the menu', () => {
    expect(mixFor('/story').rain).toBe(1)
    expect(mixFor('/visit').tram).toBe(1)
    expect(mixFor('/menu').machine).toBe(1)
    expect(mixFor('/visit/').tram).toBe(1)
  })

  it('has a quiet night for every other page', () => {
    expect(mixFor('/privacy')).toEqual(mixFor('/nowhere'))
    expect(mixFor('/privacy').rain).toBeGreaterThan(0)
  })
})

describe('the gap before a sound comes again', () => {
  it('is about the base, never regular', () => {
    expect(nextGap(30, 1, 0)).toBeCloseTo(18)
    expect(nextGap(30, 1, 1)).toBeCloseTo(42)
  })

  it('is shorter the more of the sound the mix asks for', () => {
    expect(nextGap(30, 1, 0.5)).toBeLessThan(nextGap(30, 0.5, 0.5))
  })

  it('never comes for a sound the mix leaves out', () => {
    expect(nextGap(30, 0, 0.5)).toBe(Number.POSITIVE_INFINITY)
  })
})
