import { afterEach, describe, expect, it, vi } from 'vitest'
import { RELOAD_GUARD_MS, reloadOnStaleChunk } from './reloadOnStaleChunk'

function preloadError(): Event {
  const event = new Event('vite:preloadError', { cancelable: true })
  window.dispatchEvent(event)
  return event
}

describe('reloadOnStaleChunk', () => {
  let stop: (() => void) | undefined
  afterEach(() => {
    stop?.()
    sessionStorage.clear()
  })

  it('reloads once on a failed chunk and swallows the error', () => {
    const reload = vi.fn()
    stop = reloadOnStaleChunk(window, reload, () => 1_000_000)
    const event = preloadError()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
  })

  it('lets a second failure soon after the reload through instead of looping', () => {
    const reload = vi.fn()
    let time = 1_000_000
    stop = reloadOnStaleChunk(window, reload, () => time)
    preloadError()
    time += RELOAD_GUARD_MS - 1
    const second = preloadError()
    expect(reload).toHaveBeenCalledTimes(1)
    expect(second.defaultPrevented).toBe(false)
  })

  it('reloads again for a failure after the guard has passed, as after a later deploy', () => {
    const reload = vi.fn()
    let time = 1_000_000
    stop = reloadOnStaleChunk(window, reload, () => time)
    preloadError()
    time += RELOAD_GUARD_MS
    preloadError()
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('stops listening when stopped', () => {
    const reload = vi.fn()
    reloadOnStaleChunk(window, reload, () => 1_000_000)()
    preloadError()
    expect(reload).not.toHaveBeenCalled()
  })
})
