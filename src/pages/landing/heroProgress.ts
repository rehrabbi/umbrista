import { CHAPTERS } from '../../scene/journey/chapters'
import { journeyProgress } from '../../scene/journey/progress'
import type { ReadonlyStore } from '../../sequence/store'

/*
 * How far the landing's hero sequence has played, 0 to 1, read from the journey (chapters.ts): it
 * starts as the cup chapter starts (journey 1, frame 0) and ends as the last cup's chapter ends
 * (journey 5, the last frame), evenly across the four chapters. Through the craft film it holds
 * frame 0; it is a store outside React, so a scroll frame redraws only the canvas.
 */

/** The first chapter the hero sequence plays through: the cup under the lamp. */
const FIRST = 1
const SPAN = CHAPTERS.length - FIRST

/** The hero's progress (0..1) at a journey progress (0..CHAPTERS.length). A missing value is 0. */
export function heroAt(journey: number): number {
  const at = (journey - FIRST) / SPAN
  // `!(at > 0)` also catches NaN.
  if (!(at > 0)) return 0
  return Math.min(at, 1)
}

/**
 * A store that reads `source` through `map`, telling its listeners only when the mapped value
 * changes. It listens to its source only while it has listeners of its own.
 */
export function mapStore(source: ReadonlyStore<number>, map: (value: number) => number): ReadonlyStore<number> {
  const listeners = new Set<() => void>()
  let last = map(source.get())
  let stop: (() => void) | null = null

  const changed = () => {
    const next = map(source.get())
    if (Object.is(next, last)) return
    last = next
    for (const listener of listeners) listener()
  }

  return {
    get: () => map(source.get()),
    subscribe(listener) {
      if (!stop) {
        // Starts from the value now: a change made while nobody listened is not compared against.
        last = map(source.get())
        stop = source.subscribe(changed)
      }
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && stop) {
          stop()
          stop = null
        }
      }
    },
  }
}

/** The landing's hero sequence progress, following the journey. */
export const heroProgress: ReadonlyStore<number> = mapStore(journeyProgress, heroAt)
