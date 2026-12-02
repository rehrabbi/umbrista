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
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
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
