/*
 * The landing's scroll journey: the café's night in five chapters (owner decision 2026-11-27):
 * the craft (the hero: the crema and its steam, full screen), the cup under the lamp, dusk on the
 * street, the window, the last cup. The hero sequence takes the stage in the second chapter and
 * plays through to the end (src/pages/landing/heroProgress.ts).
 *
 * Journey progress counts chapters: 0 is the top of the first chapter, 1 its end, 1.5 halfway
 * through the second, and so on up to CHAPTERS.length. A chapter is "halfway" when its middle is at
 * the middle of the screen.
 */
import type { LoopName, StillName } from '../../media/manifest'

export interface Chapter {
  id: string
  /** The chapter's name, shown small with its number. */
  title: string
  /** The chapter's one line in the brand voice; the first chapter's is the landing's promise. */
  line: string
  /** The photograph that fills the chapter, edge to edge, from public/media. None for a lit-only scene. */
  still?: StillName
  /** A silent loop that plays over the still, edge to edge, from public/media. */
  loop?: LoopName
}

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'craft',
    title: 'The craft',
    line: 'We open when the light goes.',
    still: 'steam-loop-poster',
    loop: 'steam-loop',
  },
  {
    id: 'cup',
    title: 'The cup under the lamp',
    line: 'One lamp, one cup, and the whole night ahead of it.',
  },
  {
    id: 'dusk',
    title: 'The pour',
    line: 'The milk goes in from high, and blooms up through the crema.',
    still: 'street-dusk',
  },
  {
    id: 'window',
    title: 'The rosetta',
    line: 'One pour, one leaf at a time, for whoever is still here at two.',
    still: 'rain-window',
  },
  {
    id: 'last-cup',
    title: 'The last cup',
    line: 'We close at three. The last cup is never rushed.',
  },
]

/** The index of a chapter by its id (the ids above are fixed). */
export function chapterIndex(id: string): number {
  return CHAPTERS.findIndex((chapter) => chapter.id === id)
}

/** Which chapter a journey progress falls in, and how far through it (0..1). */
export function chapterAt(progress: number): { index: number; local: number } {
  const last = CHAPTERS.length - 1
  if (!(progress > 0)) return { index: 0, local: 0 }
  if (progress >= CHAPTERS.length) return { index: last, local: 1 }
  const index = Math.floor(progress)
  return { index, local: progress - index }
}
