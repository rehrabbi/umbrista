import { useLayoutEffect, type RefObject } from 'react'

/*
 * How far a chapter's headline has travelled up the screen, for the line's own motion
 * (ChapterLines.css reads it as --p). It is 0 while the headline's top is still below the screen,
 * and 1 once that top has climbed to LINE_DONE_AT of the way down, so every line has finished
 * moving, and reads whole, well before it leaves the screen.
 */

/** Where, as a share of the screen's height from the top, a line has finished moving. */
export const LINE_DONE_AT = 0.35

/** The line's progress (0..1) from its headline's top (px from the top of the screen) and the screen's height. */
export function lineProgress(top: number, viewport: number): number {
  if (!(viewport > 0)) return 1
  const progress = (viewport - top) / (viewport * (1 - LINE_DONE_AT))
  return Math.min(1, Math.max(0, progress))
}

/**
 * Follow the scroll and keep the chapter's --p current, once a frame at most. Only with motion
 * allowed: otherwise --p keeps its default of 1 (Landing.css), so each line shows its finished
 * design, still.
 */
export function useLineProgress(section: RefObject<HTMLElement | null>, enabled: boolean): void {
  useLayoutEffect(() => {
    const element = section.current
    if (!enabled || !element) return
    const line = element.querySelector<HTMLElement>('.chapter-line') ?? element
    let frame = 0
    const update = () => {
      frame = 0
      element.style.setProperty('--p', lineProgress(line.getBoundingClientRect().top, window.innerHeight).toFixed(3))
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      element.style.removeProperty('--p')
    }
  }, [section, enabled])
}
