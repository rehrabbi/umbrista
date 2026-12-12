import { useEffect, useState } from 'react'

/**
 * Has the page finished loading, and the browser had a quiet moment since? For what lies below
 * the first screen (the footer): its code is asked for only then, so it never competes with the
 * page's own code and pictures for the first paint.
 */
export function useAfterLoad(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let idle: number | ReturnType<typeof setTimeout> | undefined
    const start = () => {
      if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(() => setReady(true), { timeout: 1500 })
      else idle = setTimeout(() => setReady(true), 100)
    }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => {
      window.removeEventListener('load', start)
      if (typeof idle === 'number' && typeof cancelIdleCallback === 'function') cancelIdleCallback(idle)
      else clearTimeout(idle)
    }
  }, [])
  return ready
}
