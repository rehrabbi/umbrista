// Which source frames a sequence keeps, and where each kept frame is served from. Shared by the
// page and by `npm run frames` (scripts/frames.mjs imports this file), so the frames that are cut
// and the URLs that are drawn can never disagree.

import type { SequenceId, SequenceTier } from './manifest'

/**
 * The source frame indices (0-based) to keep, `target` of them, evenly spaced from frame 0.
 *
 * A loop's last source frame equals its first, so it is never kept: the step from the last kept
 * frame back round to frame 0 is the same as every other step, and a turn wraps with no repeated
 * or skipped frame. A clip that does not loop keeps both its first and its last frame.
 */
export function planFrames(sourceFrames: number, target: number, loop: boolean): number[] {
  // The span the kept frames cover, in source frames: a loop ends where it began.
  const span = sourceFrames - 1
  const usable = loop ? span : sourceFrames
  if (!Number.isInteger(sourceFrames) || !Number.isInteger(target) || target < 2 || target > usable) {
    throw new RangeError(`cannot keep ${target} of ${sourceFrames} frames (${loop ? 'loop' : 'no loop'})`)
  }
  const step = loop ? span / target : span / (target - 1)
  return Array.from({ length: target }, (_, i) => Math.round(i * step))
}

/** The URL of a kept frame, by its 0-based index: frame 0 is `f001.webp`. */
export function frameUrl(id: SequenceId, tier: SequenceTier, index: number): string {
  return `/sequences/${id}/${tier}/f${String(index + 1).padStart(3, '0')}.webp`
}
