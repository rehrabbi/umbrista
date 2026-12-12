import { lazy, Suspense, useEffect, useState } from 'react'
import type { Bean } from '../ui/scene/Scatter'

/*
 * What a page shows only once it has loaded: the footer (App.tsx) and the beans scattered over a
 * page (LateScatter). This module is part of the first bundle, so a page that uses it adds no
 * request of its own; what it shows is fetched later.
 */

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

const Scatter = lazy(() => import('../ui/scene/Scatter'))

/**
 * A page's scattered beans (Scatter.tsx), asked for only once the page has loaded and the browser
 * is idle, so neither their code nor their drawing is in the way of the first paint.
 */
export function LateScatter({ beans, className }: { beans: readonly Bean[]; className?: string }) {
  const ready = useAfterLoad()
  if (!ready) return null
  return (
    <Suspense fallback={null}>
      <Scatter beans={beans} className={className} />
    </Suspense>
  )
}
