import { lazy, Suspense, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Link } from 'react-router'
import { Picture } from '../media/Picture'
import { VideoLoop } from '../media/VideoLoop'
import { usePrefersReducedMotion } from '../media/usePrefersReducedMotion'
import { CHAPTERS, chapterIndex } from '../scene/journey/chapters'
import { journeyProgress } from '../scene/journey/progress'
import { whenScenesMayStart } from '../scene/gate'
import { OpeningTime } from '../time/OpeningTime'
import { buttonClasses } from '../ui/Button'
import { PageHeading } from '../ui/PageHeading'
import { ChapterLine, HeroLine } from './landing/ChapterLines'
import { CupStage, HeroStill } from './landing/CupStage'
import { useLineProgress } from './landing/lineProgress'
import { NightRail } from './landing/NightRail'
import './Landing.css'

/** The props that drift past the chapters: only while the hero plays, so their code comes with it. */
const JourneyProps = lazy(() => import('./landing/JourneyProps').then((module) => ({ default: module.JourneyProps })))

const chapter = (id: string) => CHAPTERS[chapterIndex(id)]!
const CRAFT = chapter('craft')
const CUP = chapter('cup')
const DUSK = chapter('dusk')
const WINDOW = chapter('window')
const LAST_CUP = chapter('last-cup')

/**
 * Where nothing scrubs, each of chapters 2 to 5 shows the hero frame at its own middle (15, 45, 75
 * and 105 of 120), described for what that frame shows.
 */
const STILLS: Record<string, { frame: number; alt: string }> = {
  [CUP.id]: { frame: 15, alt: 'Milk pouring into the espresso under the lamp, the first of the pattern forming.' },
  [DUSK.id]: { frame: 45, alt: 'A rosetta bloomed across the crema, the cup on its saucer in the lamplight.' },
  [WINDOW.id]: { frame: 75, alt: 'The finished rosetta, settled, with the lamp glowing beside the cup.' },
  [LAST_CUP.id]: { frame: 105, alt: 'The last cup, half drunk, the rosetta sunk low inside it.' },
}

/** How the scroll choreography stands: waiting for intent, following the scroll, or failed to load. */
type JourneyState = 'waiting' | 'playing' | 'failed'

/**
 * The journey's scroll choreography, while motion is allowed. GSAP loads with it on the visitor's
 * first intent (they are about to scroll), or once the loaded page has been quiet a while: never
 * while the first screen loads. If it fails to load, the page shows its chapters as stills, as it
 * does under reduced motion.
 */
function useJourneyScroll(reduced: boolean, root: RefObject<HTMLElement | null>): JourneyState {
  const [state, setState] = useState<JourneyState>('waiting')

  useEffect(() => {
    const page = root.current
    if (reduced || !page) return
    let cancelled = false
    let stop: (() => void) | undefined
    const cancelWait = whenScenesMayStart(() => {
      import('./landing/journeyScroll')
        .then(({ playJourney }) => {
          if (cancelled) return
          stop = playJourney({
            chapters: [...page.querySelectorAll<HTMLElement>('section[data-chapter]')],
            onProgress: journeyProgress.set,
          })
          setState('playing')
        })
        .catch(() => {
          if (!cancelled) setState('failed')
        })
    })
    return () => {
      cancelled = true
      cancelWait()
      stop?.()
      journeyProgress.set(0)
    }
  }, [reduced, root])

  return state
}

interface ChapterProps {
  id: string
  className?: string
  /** Nothing scrubs (reduced motion, or the choreography could not load): show a still instead. */
  still: boolean
  /** Motion is allowed: the headline moves with the scroll, the way its words read (ChapterLines). */
  motion: boolean
  /** The hero is playing on its stage: things drift past the chapter (JourneyProps). */
  playing?: boolean
  /** The chapter's small name, above its headline. */
  title: string
  /** Anything after the headline. */
  children?: ReactNode
}

/**
 * A chapter after the first. It fades up as it arrives, with or without reduced motion (a fade is
 * not movement); without IntersectionObserver it is simply shown. Its headline is drawn the way its
 * words read (ChapterLines), and with motion allowed it moves as the visitor scrolls it up the
 * screen; with reduced motion it shows its finished design. Where nothing scrubs (`still`) it shows
 * its own frame of the hero beside its headline; while the hero plays, its props drift past
 * (JourneyProps).
 */
function Chapter({ id, className, still, motion, playing = false, title, children }: ChapterProps) {
  const frame = still ? STILLS[id] : undefined
  const ref = useRef<HTMLElement>(null)
  const [arrived, setArrived] = useState(() => typeof IntersectionObserver === 'undefined')
  useLineProgress(ref, motion)

  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setArrived(true)
        observer.disconnect()
      },
      { rootMargin: '0px 0px -15% 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={ref}
      data-chapter={id}
      data-fade={arrived ? 'in' : 'waiting'}
      className={['chapter', className].filter(Boolean).join(' ')}
    >
      {playing && (
        <Suspense fallback={null}>
          <JourneyProps chapter={id} />
        </Suspense>
      )}
      <div className="chapter-copy">
        <ChapterMark title={title} />
        <h2 className="chapter-line">
          <ChapterLine id={id} />
        </h2>
        {children}
      </div>
      {frame && <HeroStill frame={frame.frame} alt={frame.alt} />}
    </section>
  )
}

/**
 * May the hero's film play? Once the page has loaded and the browser is next idle, so the poster
 * (the first screen's image) has the network to itself; never when the visitor has asked to save
 * data, and never under reduced motion, where the poster is the hero.
 */
function useFilmMayPlay(reduced: boolean): boolean {
  const [may, setMay] = useState(false)
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
    if (reduced || saveData) return
    let idle: number | ReturnType<typeof setTimeout> | undefined
    const start = () => {
      if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(() => setMay(true), { timeout: 2000 })
      else idle = setTimeout(() => setMay(true), 200)
    }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => {
      window.removeEventListener('load', start)
      if (typeof idle === 'number' && typeof cancelIdleCallback === 'function') cancelIdleCallback(idle)
      else clearTimeout(idle)
    }
  }, [reduced])
  return may
}

/** A chapter's small name, above its headline. */
function ChapterMark({ title }: { title: string }) {
  return <p className="chapter-mark">{title}</p>
}

export function Landing() {
  const reduced = usePrefersReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const journey = useJourneyScroll(reduced, root)
  // Chapters as stills: reduced motion, or the choreography could not load.
  const still = reduced || journey === 'failed'
  const filmMayPlay = useFilmMayPlay(reduced)
  // The hero plays on its stage: the choreography has loaded and motion is allowed.
  const playing = !still && journey === 'playing'

  return (
    <div ref={root} className="landing">
      {/*
       * The hero: the craft, full screen. The crema's close-up fills the viewport edge to edge (its
       * poster is the page's one priority image); the film swaps in over it, frame for frame, once
       * the page has loaded and the browser is idle; under reduced motion, or when the visitor saves
       * data, the poster stays. The copy comes first in the document, so the heading is read
       * before any picture.
       */}
      <section data-chapter={CRAFT.id} className="chapter chapter-hero">
        <div className="chapter-copy hero-copy">
          <ChapterMark title={CRAFT.title} />
          <PageHeading className="landing-title">
            <span className="landing-name">Umbrista</span> <HeroLine motion={!reduced} />
          </PageHeading>
          <p className="landing-lede">A coffee bar in Calvessa, lit from dusk until three.</p>
          <OpeningTime className="landing-hours" />
          <div className="landing-actions">
            <Link to="/reserve" className={buttonClasses('primary')}>
              Reserve a table
            </Link>
            <Link to="/menu" className={buttonClasses('secondary')}>
              See the menu
            </Link>
          </div>
        </div>
        <div className="chapter-media hero-media">
          <Picture
            name="steam-loop-poster"
            alt="Crema on a fresh espresso, close up, with steam rising from it."
            priority
            className="chapter-photo"
          />
          {filmMayPlay && <VideoLoop name="steam-loop" poster={false} className="chapter-photo hero-film" />}
        </div>
      </section>

      {/*
       * Chapters 2 to 5: the hero sequence on its pinned stage, playing as they scroll over it, the
       * headlines low and left over its scrim. Where nothing scrubs there is no stage: each chapter
       * shows its own still of the hero beside its headline instead.
       */}
      <div className="journey" data-motion={still ? 'still' : 'scroll'} data-journey={still ? undefined : journey}>
        {!still && <CupStage />}

        <Chapter
          id={CUP.id}
          playing={playing}
          className="chapter-cup"
          still={still}
          motion={!reduced}
          title={CUP.title}
        />

        <Chapter
          id={DUSK.id}
          playing={playing}
          className="chapter-dusk"
          still={still}
          motion={!reduced}
          title={DUSK.title}
        />

        <Chapter
          id={WINDOW.id}
          playing={playing}
          className="chapter-window"
          still={still}
          motion={!reduced}
          title={WINDOW.title}
        >
          <p className="chapter-note">Drawn by hand in a single pour, and nobody asking you to leave.</p>
        </Chapter>

        {/* The way on from here is the footer's last call (Footer.tsx), right after the last cup. */}
        <Chapter
          id={LAST_CUP.id}
          playing={playing}
          className="chapter-last"
          still={still}
          motion={!reduced}
          title={LAST_CUP.title}
        />
      </div>

      {/*
       * The night's clock down the right edge: each chapter's hour, the one being read lit. It comes
       * after the chapters, so the keyboard reaches the page's own links first (NightRail).
       */}
      <NightRail />
    </div>
  )
}
