/*
 * After a new deploy or an Instant Rollback, a tab opened earlier asks for page chunks whose hashed
 * names no longer exist, and the import fails. Vite announces that with a `vite:preloadError` event
 * on window. Reload once, so the tab picks up the current deploy. If a reload for the same failure
 * happened moments ago, the chunk is missing for another reason: let the error through to
 * RouteErrorBoundary instead of reloading in a loop.
 */

const KEY = 'umbrista:stale-chunk-reload'
/** A second failure within this long of the last reload is not a stale tab. */
export const RELOAD_GUARD_MS = 10_000

export function reloadOnStaleChunk(
  target: Window = window,
  reload: () => void = () => target.location.reload(),
  now: () => number = Date.now,
): () => void {
  const onPreloadError = (event: Event) => {
    let last = 0
    try {
      last = Number(target.sessionStorage.getItem(KEY)) || 0
    } catch {
      // Storage blocked: without a guard, a reload could loop, so let the error through.
      return
    }
    if (now() - last < RELOAD_GUARD_MS) return
    try {
      target.sessionStorage.setItem(KEY, String(now()))
    } catch {
      return
    }
    event.preventDefault()
    reload()
  }
  target.addEventListener('vite:preloadError', onPreloadError)
  return () => target.removeEventListener('vite:preloadError', onPreloadError)
}
