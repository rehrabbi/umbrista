/*
 * Which frame to draw, and in what order to load the rest. Pure maths, no DOM, so the player's
 * hardest edges (the seam of a loop, a clip's ends, a missing value) are tested on their own.
 *
 * A loop's frames step evenly round a whole turn and its last frame steps on to its first (S1
 * drops the clip's repeated end frame), so progress 1 is frame 0 again. A clip that does not loop
 * runs from its first frame at progress 0 to its last at progress 1.
 */

/** A value that is not a finite number counts as zero. */
function finite(value: number): number {
  return Number.isFinite(value) ? value : 0
}

/** Brings any whole-number index into 0..count−1: round a loop, or clamped to a clip's ends. */
export function wrapIndex(index: number, count: number, loop: boolean): number {
  if (count <= 0) return 0
  if (loop) return (((index % count) + count) % count) + 0
  return Math.min(count - 1, Math.max(0, index))
}

/**
 * The frame for a scroll `progress` (0..1) plus a turn `offset` in frames: wrapped when the
 * sequence loops, clamped to 0..count−1 when it does not. A missing (NaN) progress is the first
 * frame; an endless one is a clip's end (+∞ the last frame, −∞ the first) and a loop's first frame.
 */
export function frameFor(progress: number, offset: number, count: number, loop: boolean): number {
  if (!loop && (progress === Infinity || progress === -Infinity)) return progress > 0 ? Math.max(0, count - 1) : 0
  const span = loop ? count : count - 1
  const index = Math.round(finite(progress) * span + finite(offset))
  return wrapIndex(index, count, loop)
}

/**
 * Every index once, nearest to `current` first, one step forward then one back: what to load so a
 * scroll or a turn always finds a near frame ready. A loop's neighbours wrap round its seam.
 */
export function loadOrder(current: number, count: number, loop: boolean): number[] {
  const start = wrapIndex(Math.round(finite(current)), count, loop)
  const order: number[] = []
  const seen = new Set<number>()
  const add = (index: number) => {
    if (!loop && (index < 0 || index >= count)) return
    const wrapped = wrapIndex(index, count, loop)
    if (seen.has(wrapped)) return
    seen.add(wrapped)
    order.push(wrapped)
  }
  for (let distance = 0; order.length < count; distance += 1) {
    add(start + distance)
    add(start - distance)
  }
  return order
}
