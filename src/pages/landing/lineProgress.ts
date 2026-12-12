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
 * How far a chapter has passed through the screen (0..1), for the props that drift beside its
 * headline (JourneyProps.css reads it as --pass): 0 as its top comes up from the bottom of the
 * screen, 0.5 as its middle crosses the middle, 1 as its bottom leaves the top.
 */
export function passProgress(top: number, height: number, viewport: number): number {
  const travel = viewport + height
  if (!(travel > 0)) return 0.5
  return Math.min(1, Math.max(0, (viewport - top) / travel))
}

/**
 * Follow the scroll and keep the chapter's --p and --pass current, once a frame at most. Only with motion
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
      const viewport = window.innerHeight
      const box = element.getBoundingClientRect()
      element.style.setProperty('--p', lineProgress(line.getBoundingClientRect().top, viewport).toFixed(3))
      element.style.setProperty('--pass', passProgress(box.top, box.height, viewport).toFixed(3))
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
      element.style.removeProperty('--pass')
    }
  }, [section, enabled])
}
