import { loadOrder, wrapIndex } from './frameIndex'
import { SEQUENCES, type SequenceId, type SequenceTier } from './manifest'
import { frameUrl } from './plan'

/*
 * Loads a sequence's frames nearest-first and answers "what is the nearest frame I can draw?".
 *
 * Only a few frames are on their way at once, so when the visitor scrolls or turns somewhere new,
 * the next free slot goes to the frames around the new place instead of a queue of stale ones.
 * A frame that has not arrived is never drawn: the player draws the nearest one that has, so a fast
 * flick shows a close frame instead of a blank, and catches up as the frames arrive.
 */

// Each image has exactly one load and one error handler, cleared when it settles or is released.
/* oxlint-disable unicorn/prefer-add-event-listener */

/** How many frames are on their way at once. */
const IN_FLIGHT = 6
/** How many times a frame is asked for before it is given up: once, then one retry. */
const ATTEMPTS = 2

const State = { Loading: 1, Loaded: 2, Failed: 3 } as const
type State = (typeof State)[keyof typeof State]

export interface FrameLoader {
  /** Load the frames nearest `index` first, from now on. */
  want(index: number): void
  /** The loaded frame nearest `index` (round the seam of a loop), or null while none has loaded. */
  nearest(index: number): HTMLImageElement | null
  /** The index of that frame, or −1 while none has loaded. */
  nearestIndex(index: number): number
  /** Drop every frame, so the browser can free their decoded pixels. `want` starts over. */
  release(): void
}

export interface FrameLoaderOptions {
  /** Called with a frame's index as it arrives, so the player can draw the nearer frame. */
  onLoad?: (index: number) => void
}

export function createFrameLoader(
  id: SequenceId,
  tier: SequenceTier,
  { onLoad }: FrameLoaderOptions = {},
): FrameLoader {
  const { frames: count, loop } = SEQUENCES[id]
  let images: (HTMLImageElement | undefined)[] = []
  let states: (State | undefined)[] = []
  let attempts: number[] = []
  let order: number[] = []
  let current = -1
  let inFlight = 0
  // Bumped on release, so a frame that arrives afterwards is ignored.
  let generation = 0

  function request(index: number): void {
    const image = new Image()
    const born = generation
    image.decoding = 'async'
    images[index] = image
    states[index] = State.Loading
    attempts[index] = (attempts[index] ?? 0) + 1
    inFlight += 1
    const settle = (state: State) => {
      image.onload = null
      image.onerror = null
      if (born !== generation) return
      inFlight -= 1
      // A frame that failed is asked for once more (a dropped connection), then skipped.
      states[index] = state === State.Failed && (attempts[index] ?? 0) < ATTEMPTS ? undefined : state
      if (state === State.Loaded) onLoad?.(index)
      pump()
    }
    image.onload = () => settle(State.Loaded)
    image.onerror = () => settle(State.Failed)
    image.src = frameUrl(id, tier, index)
  }

  function pump(): void {
    for (const index of order) {
      if (inFlight >= IN_FLIGHT) return
      if (states[index] === undefined) request(index)
    }
  }

  function nearestIndex(index: number): number {
    const start = wrapIndex(Math.round(index), count, loop)
    const reach = loop ? Math.floor(count / 2) : count - 1
    for (let distance = 0; distance <= reach; distance += 1) {
      for (const candidate of [start + distance, start - distance]) {
        if (!loop && (candidate < 0 || candidate >= count)) continue
        const wrapped = wrapIndex(candidate, count, loop)
        if (states[wrapped] === State.Loaded) return wrapped
      }
    }
    return -1
  }

  return {
    want(index) {
      const next = wrapIndex(Math.round(index), count, loop)
      if (next !== current || order.length === 0) {
        current = next
        order = loadOrder(next, count, loop)
      }
      pump()
    },
    nearest(index) {
      const found = nearestIndex(index)
      return found < 0 ? null : (images[found] ?? null)
    },
    nearestIndex,
    release() {
      generation += 1
      for (const image of images) {
        if (!image) continue
        image.onload = null
        image.onerror = null
        // Cancels a fetch still on its way (an empty source requests nothing).
        image.src = ''
      }
      images = []
      states = []
      attempts = []
      order = []
      current = -1
      inFlight = 0
    },
  }
}
