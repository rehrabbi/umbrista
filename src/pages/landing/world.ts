import type { StillName } from '../../media/manifest'
import { CHAPTERS } from '../../scene/journey/chapters'

/** A photograph of the night around the cup, for the chapter it belongs to. */
export interface World {
  /** The chapter's id (chapters.ts). */
  id: string
  still: StillName
  /** The journey progress at the chapter's middle, where the world is clearest. */
  middle: number
}

/**
 * The worlds around the cup on its stage (owner's word, 2026-12-12: immersive): each chapter after
 * the hero that has a photograph of its own (chapters.ts) shows it around the cup, so the cup
 * stands in a place and not on a plain night: the street at dusk for the pour, the rain on the
 * window for the rosetta.
 */
export const WORLDS: readonly World[] = CHAPTERS.flatMap((chapter, index) =>
  index > 0 && chapter.still ? [{ id: chapter.id, still: chapter.still, middle: index + 0.5 }] : [],
)

/** How far from its chapter's middle a world still shows, in chapters. */
const REACH = 0.85

/**
 * How clearly a world shows at this point of the journey: 1 at its chapter's middle, easing to 0
 * at REACH either side, so one world fades out as the next fades in.
 */
export function worldWeight(journey: number, middle: number): number {
  const distance = Math.abs(journey - middle)
  // `!(distance < REACH)` also catches NaN.
  if (!(distance < REACH)) return 0
  const t = 1 - distance / REACH
  return t * t * (3 - 2 * t)
}
