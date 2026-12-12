import { useEffect } from 'react'

/**
 * Follows the visitor's look (depth.ts) once `ready`: its code comes after the page has loaded,
 * never with the first paint.
 */
export function useDepth(ready: boolean): void {
  useEffect(() => {
    if (!ready) return
    let cancelled = false
    let stop: (() => void) | undefined
    import('./depth')
      .then(({ startDepth }) => {
        if (!cancelled) stop = startDepth()
      })
      .catch(() => {})
    return () => {
      cancelled = true
      stop?.()
    }
  }, [ready])
}
