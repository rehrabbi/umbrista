import { useSyncExternalStore } from 'react'
import { createStore, mapStore, type ReadonlyStore } from '../sequence/store'

/*
 * The bar's scroll progress, kept outside React so a scroll frame re-renders nothing on the page:
 * each drink's player reads its own turn from it (drinkProgress) and redraws only its canvas. Like
 * the landing's journey progress (scene/journey/progress.ts).
 */

/**
 * How far through the bar the visitor is, in drinks: drink `i` is centred on the screen at `i + 0.5`,
 * its section's top crossing the middle of the screen at `i` and its foot at `i + 1`. It runs from
 * -1 a section before the bar to the number of drinks plus one a section after it.
 */
export const barProgress = createStore(-1)

/** The drink on screen for a bar progress: its index, within the bar's `count` drinks. */
function drinkOnScreen(progress: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.floor(progress)))
}

/**
 * The drinks whose turns play: the one on screen and its neighbours, so the next one has frames
 * before it comes into view. Indices in order.
 */
export function liveDrinks(progress: number, count: number): number[] {
  const at = drinkOnScreen(progress, count)
  const live: number[] = []
  for (let index = at - 1; index <= at + 1; index++) if (index >= 0 && index < count) live.push(index)
  return live
}

const onScreenStores = new Map<number, ReadonlyStore<number>>()

/**
 * The drink on screen in a bar of `count` drinks, as a store derived from the bar's progress: it
 * tells its listeners only when another drink arrives, not on every scroll frame. One per bar size,
 * shared by every drink.
 */
function onScreenStore(count: number): ReadonlyStore<number> {
  let store = onScreenStores.get(count)
  if (!store) {
    store = mapStore(barProgress, (progress) => drinkOnScreen(progress, count))
    onScreenStores.set(count, store)
  }
  return store
}

const noSubscription = () => () => {}

/**
 * Is drink `index` the one on screen or a neighbour, so its sequence plays? As React state: checked
 * only when the drink on screen changes. Without `follow` (reduced motion) it reads the bar once
 * and listens to nothing.
 */
export function useDrinkNear(index: number, count: number, follow: boolean): boolean {
  const onScreen = onScreenStore(count)
  const read = () => liveDrinks(onScreen.get(), count).includes(index)
  return useSyncExternalStore(follow ? onScreen.subscribe : noSubscription, read, read)
}

/**
 * How far drink `index` has turned at a bar progress, 0 to 1 round a loop: once round while its
 * section crosses the screen, from half way round as it comes on screen from below (the bar at
 * `index - 0.5`) through its front, frame 0 and the approved still, as it holds the middle of the
 * screen (`index + 0.5`), to half way round again as it leaves at the top (`index + 1.5`). It holds
 * half way round before and after.
 */
export function drinkTurnAt(progress: number, index: number): number {
  const centred = (progress - index - 0.5) / 2
  // A missing (NaN) progress is the front.
  const turn = Number.isNaN(centred) ? 0 : Math.min(0.5, Math.max(-0.5, centred))
  return turn - Math.floor(turn)
}

/**
 * Drink `index`'s sequence progress, following the bar, for a sequence of `frames` frames. It tells
 * its player only when the frame changes. The drinks' clips turn them to the left as they play (a
 * cup's handle comes round towards the visitor), so scrolling down, like "Turn right", plays the clip
 * backwards and turns the drink to the right.
 */
export function drinkProgress(index: number, frames: number): ReadonlyStore<number> {
  return mapStore(barProgress, (progress) => 1 - Math.round(drinkTurnAt(progress, index) * frames) / frames)
}

/**
 * The bar's progress for a scroll position, from the drinks' sections: `centre` is the middle of
 * the screen and `tops` and `heights` the sections', all in page pixels. Continuous across the
 * sections, from -1 a section before the bar to the number of drinks plus one a section after it.
 */
export function barProgressAt(centre: number, tops: ArrayLike<number>, heights: ArrayLike<number>): number {
  const count = tops.length
  if (count === 0) return -1
  for (let index = 0; index < count; index++) {
    const top = tops[index]!
    const height = heights[index]!
    if (centre < top) return index === 0 ? Math.max(-1, (centre - top) / height) : index
    if (centre < top + height) return index + (centre - top) / Math.max(1, height)
  }
  // Past the last drink's section, on until it has left the screen.
  const last = heights[count - 1]!
  return count + Math.min(1, (centre - tops[count - 1]! - last) / Math.max(1, last))
}

/**
 * Follow the scroll through the bar: measures the sections when the page lays out (not on every
 * frame: on a resize, or when anything on the page changes size, which can move the bar) and writes
 * the progress on each scroll, at most once a frame. Returns the cleanup.
 */
export function followBar(sections: readonly HTMLElement[]): () => void {
  const tops = new Float64Array(sections.length)
  const heights = new Float64Array(sections.length)
  let frame = 0

  const measure = () => {
    for (let index = 0; index < sections.length; index++) {
      const box = sections[index]!.getBoundingClientRect()
      tops[index] = box.top + window.scrollY
      heights[index] = box.height
    }
  }
  const write = () => {
    frame = 0
    barProgress.set(barProgressAt(window.scrollY + window.innerHeight / 2, tops, heights))
  }
  const onScroll = () => {
    if (frame === 0) frame = requestAnimationFrame(write)
  }
  const onResize = () => {
    measure()
    onScroll()
  }

  measure()
  write()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize)
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize)
  for (const section of sections) observer?.observe(section)
  // Anything above the bar that grows or shrinks moves it: the page's own size changes with it.
  observer?.observe(document.body)

  return () => {
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    observer?.disconnect()
    if (frame !== 0) cancelAnimationFrame(frame)
    barProgress.set(-1)
  }
}
