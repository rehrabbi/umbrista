import { describe, expect, it } from 'vitest'
import { LINE_DONE_AT, lineProgress, passProgress } from './lineProgress'

describe('lineProgress', () => {
  it('is 0 while the headline is still below the screen', () => {
    expect(lineProgress(800, 800)).toBe(0)
    expect(lineProgress(1200, 800)).toBe(0)
  })

  it('is 1 once the headline has climbed to its finishing point, and stays there', () => {
    expect(lineProgress(800 * LINE_DONE_AT, 800)).toBe(1)
    expect(lineProgress(0, 800)).toBe(1)
    expect(lineProgress(-500, 800)).toBe(1)
  })

  it('runs evenly in between', () => {
    const halfway = 800 - (800 * (1 - LINE_DONE_AT)) / 2
    expect(lineProgress(halfway, 800)).toBeCloseTo(0.5)
  })

  it('shows the finished line when the screen has no height', () => {
    expect(lineProgress(100, 0)).toBe(1)
  })
})

describe('passProgress', () => {
  it('runs from 0 as the chapter comes up from below to 1 as it leaves the top', () => {
    expect(passProgress(800, 600, 800)).toBe(0)
    expect(passProgress(100, 600, 800)).toBe(0.5)
    expect(passProgress(-600, 600, 800)).toBe(1)
  })

  it('holds at its ends, and is halfway when nothing can be measured', () => {
    expect(passProgress(2000, 600, 800)).toBe(0)
    expect(passProgress(-2000, 600, 800)).toBe(1)
    expect(passProgress(0, 0, 0)).toBe(0.5)
  })
})
