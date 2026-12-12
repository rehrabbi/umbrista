import { useEffect, useState } from 'react'

/** Near the top of the page the header always shows. */
export const TOP_ZONE_PX = 80
/** How far the page must move one way before the header changes, so a jittery trackpad cannot flicker it. */
export const THRESHOLD_PX = 8

/**
 * Should the header be hidden, the page having moved from `fromY` to `toY`? `null` means the move
 * was too small to decide, so the header stays as it is. Down hides it, up brings it back, and it
 * always shows near the top.
 */
export function headerHiddenAfter(fromY: number, toY: number): boolean | null {
  if (toY <= TOP_ZONE_PX) return false
  if (Math.abs(toY - fromY) < THRESHOLD_PX) return null
  return toY > fromY
}

/**
 * True while the visitor is reading down the page, false as soon as they scroll back up. Reads the
 * window's own scroll position once a frame at most, so it follows Lenis (which moves the window)
 * as well as a plain scroll.
 */
export function useHideOnScroll(): boolean {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    let from = window.scrollY
    let frame = 0
    const update = () => {
      frame = 0
      const to = window.scrollY
      const next = headerHiddenAfter(from, to)
      if (next === null) return
      from = to
      setHidden(next)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  return hidden
}
