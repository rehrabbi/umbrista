import { describe, expect, it } from 'vitest'
import { setMatchMedia } from './setup'

const query = '(prefers-reduced-motion: reduce)'

// The tests in this block run in order: the first changes state, the second proves the
// beforeEach in setup.ts put the defaults back.
describe('test setup helpers reset between tests', () => {
  it('lets a test turn a media query on', () => {
    setMatchMedia(query, true)

    expect(window.matchMedia(query).matches).toBe(true)
    expect(window.matchMedia('(pointer: coarse)').matches).toBe(false)
  })

  it('starts the next test with media queries off', () => {
    expect(window.matchMedia(query).matches).toBe(false)
  })
})
