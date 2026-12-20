import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { useMaxWidth } from '../../media/usePrefersReducedMotion'
import { useScenesMayStart } from '../../scene/gate'
import { journeyProgress } from '../../scene/journey/progress'
import { FrameSequence, PHONE_MAX_PX } from '../../sequence/FrameSequence'
import { SEQUENCES } from '../../sequence/manifest'
import { frameUrl } from '../../sequence/plan'
import { Picture } from '../../media/Picture'
import { cupPose } from './cupPose'
import { heroProgress } from './heroProgress'
import { STAGE_WORDS, stageWordWeight } from './stageWords'
import { WORLDS, worldWeight } from './world'
import './CupStage.css'

/** What the hero sequence shows, start to end. */
export const HERO_ALT =
  'The house espresso under the lamp; milk pours in and blooms into a rosetta; the last cup, half drunk.'

const PORTRAIT = '(orientation: portrait)'

function subscribePortrait(listener: () => void): () => void {
  const query = window.matchMedia(PORTRAIT)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** Is the screen taller than it is wide? Follows a phone being turned. */
function usePortrait(): boolean {
  return useSyncExternalStore(
    subscribePortrait,
    () => window.matchMedia(PORTRAIT).matches,
    () => false,
  )
}

/**
 * The hero cup's stage: one screen tall, sticky for the length of chapters 2 to 5, laid behind
 * them on the frames' navy, playing the hero sequence as the visitor scrolls (heroProgress.ts). A
 * wide screen is covered, the cup right of centre and clear of the headlines (CupStage.css); a
 * screen held upright shows the whole film at its own 16:9, so nothing is cropped off the cup. Nothing of it loads with the page: until
 * the visitor shows intent (src/scene/gate.ts) the stage is its navy alone, then frame 0 as a lazy
 * still, then the frames, nearest first (FrameSequence). The stage's size is the screen's, so the
 * film arriving moves nothing. On a wide screen the cup does not keep one place: it glides to its
 * own spot and size in each chapter (cupPose.ts), and the headlines take the other side. Around
 * the cup, the night it stands in (world.ts): the street at dusk for the pour, the rain on the
 * window for the rosetta, each fading in for its chapter and drifting slowly as it plays, kept
 * clear of the cup itself. They come with the frames, after the visitor's intent, as decoration.
 * Each chapter also has its word (stageWords.ts): laid huge behind the cup, so the cup stands in
 * front of it, with a small aside in the lamp's orange on its edge, for the eye only.
 */
export function CupStage() {
  const portrait = usePortrait()
  const mayStart = useScenesMayStart()
  const stage = useRef<HTMLDivElement>(null)

  // Where the cup stands (cupPose.ts), written straight to the stage so a scroll frame re-renders
  // nothing; only a wide screen reads it (CupStage.css).
  useEffect(() => {
    const element = stage.current
    if (!element) return
    const place = () => {
      const journey = journeyProgress.get()
      const { x, scale, side } = cupPose(journey)
      element.style.setProperty('--cup-x', x.toFixed(2))
      element.style.setProperty('--cup-scale', scale.toFixed(3))
      element.style.setProperty('--side', side.toFixed(3))
      for (const world of WORLDS) {
        element.style.setProperty(`--world-${world.id}`, worldWeight(journey, world.middle).toFixed(3))
        element.style.setProperty(`--drift-${world.id}`, (journey - world.middle).toFixed(3))
      }
      for (const word of STAGE_WORDS) {
        element.style.setProperty(`--word-${word.id}`, stageWordWeight(journey, word.middle).toFixed(3))
        element.style.setProperty(`--word-drift-${word.id}`, (journey - word.middle).toFixed(3))
      }
    }
    place()
    return journeyProgress.subscribe(place)
  }, [])

  return (
    <div ref={stage} className="cup-stage">
      {mayStart &&
        WORLDS.map((world) => (
          <div
            key={world.id}
            className="cup-world"
            style={
              { '--weight': `var(--world-${world.id}, 0)`, '--drift': `var(--drift-${world.id}, 0)` } as CSSProperties
            }
          >
            <Picture name={world.still} alt="" className="cup-world-photo" />
          </div>
        ))}
      <div className="cup-words" aria-hidden="true">
        {STAGE_WORDS.map((word) => (
          <span key={word.id} className="cup-word" style={wordStyle(word.id, word.word)}>
            {word.word}
            <span className="cup-aside">{word.aside}</span>
            <span className="cup-aside cup-aside-end">{word.aside}</span>
          </span>
        ))}
      </div>
      {mayStart && (
        <FrameSequence
          id="hero"
          progress={heroProgress}
          alt={HERO_ALT}
          fit={portrait ? 'contain' : 'cover'}
          mask="none"
          loading="lazy"
          className="cup-sequence"
        />
      )}
    </div>
  )
}

/** A stage word's own strength and drift (set by the stage as it plays) and its length in letters. */
function wordStyle(id: string, word: string): CSSProperties {
  return {
    '--weight': `var(--word-${id}, 0)`,
    '--drift': `var(--word-drift-${id}, 0)`,
    '--letters': word.length,
  } as CSSProperties
}

/**
 * One frame of the hero sequence as a plain picture: a chapter's still where nothing scrubs
 * (reduced motion, or a choreography that could not load). Same tier rule as the player. Its box
 * holds the frame's shape from the start; the picture itself is asked for only after the visitor's
 * intent, so nothing below the first screen loads with the page.
 */
export function HeroStill({ frame, alt }: { frame: number; alt: string }) {
  const phone = useMaxWidth(PHONE_MAX_PX + 1)
  const mayLoad = useScenesMayStart()
  const tier = phone ? 'm' : 'd'
  const { aspect, tiers } = SEQUENCES.hero
  const width = tiers[tier]
  return (
    <div className="chapter-still">
      {mayLoad && (
        <img
          src={frameUrl('hero', tier, frame)}
          alt={alt}
          width={width}
          height={Math.round((width * aspect[1]) / aspect[0])}
          loading="lazy"
          decoding="async"
        />
      )}
    </div>
  )
}
