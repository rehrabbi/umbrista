import { useSyncExternalStore } from 'react'
import { useMaxWidth } from '../../media/usePrefersReducedMotion'
import { FrameSequence, PHONE_MAX_PX } from '../../sequence/FrameSequence'
import { SEQUENCES } from '../../sequence/manifest'
import { frameUrl } from '../../sequence/plan'
import { heroProgress } from './heroProgress'
import './CupStage.css'

/** What the hero sequence shows, start to end. */
export const HERO_ALT = 'The house espresso under the lamp; milk pours in and blooms into a rosetta; the last cup, half drunk.'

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
 * them on the page navy, playing the hero sequence as the visitor scrolls (heroProgress.ts). A
 * wide screen is covered edge to edge; a screen held upright shows the whole cup and saucer,
 * letterboxed on the navy, so nothing is ever cropped off them. Until the visitor shows intent it
 * is frame 0 as a lazy still; then the frames load, nearest first (FrameSequence).
 */
export function CupStage() {
  const portrait = usePortrait()
  return (
    <div className="cup-stage">
      <FrameSequence
        id="hero"
        progress={heroProgress}
        alt={HERO_ALT}
        fit={portrait ? 'contain' : 'cover'}
        mask="none"
        loading="lazy"
        className="cup-sequence"
      />
    </div>
  )
}

/**
 * One frame of the hero sequence as a plain picture: a chapter's still where nothing scrubs
 * (reduced motion, or a choreography that could not load). Same tier rule as the player.
 */
export function HeroStill({ frame, alt }: { frame: number; alt: string }) {
  const phone = useMaxWidth(PHONE_MAX_PX + 1)
  const tier = phone ? 'm' : 'd'
  const { aspect, tiers } = SEQUENCES.hero
  const width = tiers[tier]
  return (
    <img
      className="chapter-still"
      src={frameUrl('hero', tier, frame)}
      alt={alt}
      width={width}
      height={Math.round((width * aspect[1]) / aspect[0])}
      loading="lazy"
      decoding="async"
    />
  )
}
