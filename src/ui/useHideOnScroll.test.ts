import { describe, expect, it } from 'vitest'
import { THRESHOLD_PX, TOP_ZONE_PX, headerHiddenAfter } from './useHideOnScroll'

describe('headerHiddenAfter', () => {
  it('hides the header while the page moves down', () => {
    expect(headerHiddenAfter(400, 600)).toBe(true)
  })

  it('brings it back as soon as the page moves up', () => {
    expect(headerHiddenAfter(600, 400)).toBe(false)
  })

  it('always shows it near the top, however the page moved', () => {
    expect(headerHiddenAfter(0, TOP_ZONE_PX)).toBe(false)
    expect(headerHiddenAfter(TOP_ZONE_PX + 400, TOP_ZONE_PX - 1)).toBe(false)
  })

  it('leaves it as it is for a move too small to mean anything', () => {
    expect(headerHiddenAfter(500, 500 + THRESHOLD_PX - 1)).toBeNull()
    expect(headerHiddenAfter(500, 500 - THRESHOLD_PX + 1)).toBeNull()
  })
})
