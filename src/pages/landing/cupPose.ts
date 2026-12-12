/*
 * Where the hero cup stands on its stage, chapter by chapter, on a screen wider than it is tall
 * (owner's word, 2026-12-12: the cup should not sit in one place). Each chapter has its own spot
 * and size, held while the chapter is centred, and the cup glides from one to the next as the
 * visitor scrolls between them. The headlines take the other side of the screen (Landing.css).
 */

export interface CupPose {
  /** How far the cup's frame is shifted from the middle of the screen, in vw (positive is right). */
  x: number
  /** How large the frame is drawn, 1 being the stage's size. */
  scale: number
  /** Which side the headline is on: 0 the left, 1 the right. Between them while the cup crosses. */
  side: number
}

interface Stop extends CupPose {
  /** The journey progress (chapters.ts) at which the pose is exact: a chapter's middle. */
  at: number
}

/** The cup chapter, the pour, the rosetta and the last cup, each at its own middle. */
export const STOPS: readonly Stop[] = [
  { at: 1.5, x: 20, scale: 1, side: 0 },
  { at: 2.5, x: -24, scale: 1.25, side: 1 },
  { at: 3.5, x: 18, scale: 1.5, side: 0 },
  { at: 4.5, x: -22, scale: 0.9, side: 1 },
]

const smooth = (t: number) => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const pick = ({ x, scale, side }: Stop): CupPose => ({ x, scale, side })

/** The cup's pose at a journey progress: the first pose before it, the last after it. */
export function cupPose(journey: number): CupPose {
  const first = STOPS[0]!
  const last = STOPS.at(-1)!
  // `!(journey > first.at)` also catches NaN.
  if (!(journey > first.at)) return pick(first)
  if (journey >= last.at) return pick(last)
  const next = STOPS.findIndex((stop) => stop.at > journey)
  const from = STOPS[next - 1]!
  const to = STOPS[next]!
  const t = smooth((journey - from.at) / (to.at - from.at))
  return { x: mix(from.x, to.x, t), scale: mix(from.scale, to.scale, t), side: mix(from.side, to.side, t) }
}
