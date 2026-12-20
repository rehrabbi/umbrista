import { useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '../../media/usePrefersReducedMotion'
import { CHAPTERS } from '../../scene/journey/chapters'
import { smoothScroller } from '../../scroll/useSmoothScroll'
import './NightRail.css'

/*
 * The night's clock (the owner's word, 2026-12-20): a slim rail down the right edge of the landing
 * with the hour of each chapter, from the lamps coming on to the last cup. The chapter being read is
 * lit like a lamp, its hour in lamp-dot digits; the others wait quietly. Choosing an hour takes the
 * visitor to that chapter, smoothly unless they prefer reduced motion.
 */

/** Each chapter's hour on the night's clock, in journey order (one per entry in CHAPTERS). */
export const NIGHT_HOURS: Readonly<Record<string, string>> = {
  craft: '18:40',
  cup: '20:10',
  dusk: '21:30',
  window: '23:50',
  'last-cup': '01:50',
}

/** The chapter sections on the page, in journey order. */
function chapterSections(): HTMLElement[] {
  return CHAPTERS.map((chapter) => document.querySelector<HTMLElement>(`[data-chapter="${chapter.id}"]`)).filter(
    (section): section is HTMLElement => section !== null,
  )
}

/** The chapter being read: the last one whose top has passed the middle of the screen. */
function chapterAtMiddle(): number {
  const middle = window.innerHeight / 2
  let current = 0
  chapterSections().forEach((section, index) => {
    if (section.getBoundingClientRect().top <= middle) current = index
  })
  return current
}

/** Where the page stands with a chapter centred on the screen (the first chapter is the top). */
function chapterTop(section: HTMLElement, index: number): number {
  if (index === 0) return 0
  const box = section.getBoundingClientRect()
  return Math.max(0, window.scrollY + box.top + (box.height - window.innerHeight) / 2)
}

/** Follow which chapter is at the middle of the screen, at most once a frame. */
function useChapterAtMiddle(): number {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      setCurrent(chapterAtMiddle())
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return current
}

export function NightRail() {
  const reduced = usePrefersReducedMotion()
  const current = useChapterAtMiddle()

  const goTo = (index: number) => {
    const section = chapterSections()[index]
    if (!section) return
    const top = chapterTop(section, index)
    const lenis = smoothScroller()
    if (lenis && !reduced) lenis.scrollTo(top)
    else window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <nav className="night-rail" aria-label="The night, hour by hour">
      <ol className="night-rail-hours">
        {CHAPTERS.map((chapter, index) => (
          <li key={chapter.id} className="night-rail-stop">
            <button
              type="button"
              className="night-rail-button"
              aria-current={index === current ? 'step' : undefined}
              onClick={() => goTo(index)}
            >
              <span className="night-rail-title">{chapter.title}</span>
              <span className="night-rail-hour">
                <span className="night-rail-digits">{NIGHT_HOURS[chapter.id]}</span>
              </span>
              <span className="night-rail-lamp" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}
