import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { smoothScroller } from '../scroll/useSmoothScroll'

/**
 * Each new page opens at its top. Without this the window keeps the last page's scroll, so a link
 * followed from the footer lands the visitor at the next page's footer (owner's report, 2026-12-12).
 *
 * Runs before paint, once per change of path, and only for a link or a redirect: back and forward
 * (POP) are left to the browser, which puts the visitor back where they were, and a link to a
 * #section is left to the jump to that section. Through Lenis when smooth scrolling is on, so its
 * own idea of the scroll is reset too and it does not glide back down.
 */
export function useScrollToTop(): void {
  const { pathname, hash } = useLocation()
  const navigation = useNavigationType()
  // The path the page was last settled on: the first render's path never scrolls.
  const settled = useRef(pathname)

  useLayoutEffect(() => {
    if (pathname === settled.current) return
    settled.current = pathname
    if (navigation === 'POP' || hash) return
    const lenis = smoothScroller()
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
    else window.scrollTo(0, 0)
  }, [pathname, hash, navigation])
}
