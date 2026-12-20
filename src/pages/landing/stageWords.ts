import { chapterIndex } from '../../scene/journey/chapters'

/** A chapter's word on the cup's stage: one huge word behind the cup, and a small aside before it. */
export interface StageWord {
  /** The chapter's id (chapters.ts). */
  id: string
  /** The word set behind the cup, for the eye only; the chapter's own text says it all. */
  word: string
  /** The few small words set in front of the cup, in the lamp's orange. */
  aside: string
  /** The journey progress at the chapter's middle, where the word stands clearest. */
  middle: number
}

/**
 * The words on the cup's stage (owner's word, 2026-12-20: the inspiration combined for Umbrista).
 * Each chapter the cup plays through has one word, laid huge behind the cup so the cup stands in
 * front of it, and a small aside in the lamp's orange laid over the cup's foot. The words are only
 * for the eye: each chapter says the same in its own headline and line.
 */
export const STAGE_WORDS: readonly StageWord[] = [
  { id: 'cup', word: 'Lamp', aside: 'One cup, the whole night' },
  { id: 'dusk', word: 'Pour', aside: 'From high, into the crema' },
  { id: 'window', word: 'Rosetta', aside: 'For whoever is here at two' },
  { id: 'last-cup', word: 'Last cup', aside: 'Never rushed' },
].map((word) => ({ ...word, middle: chapterIndex(word.id) + 0.5 }))

/** How far from its chapter's middle a word stands at full strength, in chapters. */
const HOLD = 0.2

/** How far from its chapter's middle a word has gone entirely, in chapters. */
const GONE = 0.48

/**
 * How strongly a word shows at this point of the journey: fully through the middle of its chapter,
 * easing out before the chapter ends, so one word has gone before the next arrives and two are
 * never laid over each other.
 */
export function stageWordWeight(journey: number, middle: number): number {
  const distance = Math.abs(journey - middle)
  // `!(distance < GONE)` also catches NaN.
  if (!(distance < GONE)) return 0
  if (distance <= HOLD) return 1
  const t = 1 - (distance - HOLD) / (GONE - HOLD)
  return t * t * (3 - 2 * t)
}
