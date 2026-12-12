import { describe, expect, it } from 'vitest'
import { STOPS, cupPose } from './cupPose'

describe('cupPose', () => {
  it('holds each chapter’s own pose at that chapter’s middle', () => {
    for (const { at, ...pose } of STOPS) expect(cupPose(at)).toEqual(pose)
  })

  it('stands right of centre, headline left, before the journey reaches the cup chapter', () => {
    expect(cupPose(0)).toEqual({ x: 20, scale: 1, side: 0 })
    expect(cupPose(Number.NaN)).toEqual({ x: 20, scale: 1, side: 0 })
  })

  it('crosses to the left for the pour, gliding halfway at the chapters’ meeting', () => {
    const between = cupPose(2)
    expect(between.x).toBeCloseTo(-2)
    expect(between.side).toBeCloseTo(0.5)
    expect(cupPose(1.75).x).toBeGreaterThan(cupPose(2.25).x)
  })

  it('keeps the last cup’s pose past the end of the journey', () => {
    expect(cupPose(5)).toEqual({ x: -22, scale: 0.9, side: 1 })
  })
})
