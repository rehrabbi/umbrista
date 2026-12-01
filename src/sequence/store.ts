/*
 * A value that lives outside React and tells its readers when it changes, the shape the scroll
 * journey already uses (src/scene/journey/progress.ts). A scroll or drag frame then redraws only
 * the canvas that reads it, never the page around it.
 */

export interface ReadonlyStore<T> {
  get(): T
  /** Calls `listener` after every change. Returns a function that stops it. */
  subscribe(listener: () => void): () => void
}

export interface Store<T> extends ReadonlyStore<T> {
  set(next: T): void
}

/** A store holding `initial`. Setting the same value, or NaN, changes nothing and tells no one. */
export function createStore<T>(initial: T): Store<T> {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value) || (typeof next === 'number' && Number.isNaN(next))) return
      value = next
      for (const listener of [...listeners]) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
