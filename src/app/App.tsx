import { lazy, Suspense } from 'react'
import { useLocation } from 'react-router'
import { CartProvider } from '../cart/CartProvider'
import { useSmoothScroll } from '../scroll/useSmoothScroll'
import { Nav } from '../ui/Nav'
import { SkipLink } from '../ui/SkipLink'
import { Toaster } from '../ui/Toast'
import './App.css'
import { RouteErrorBoundary } from './RouteErrorBoundary'
import { RouteTitleProvider, useDocumentTitle } from './routeTitle'
import { AppRoutes } from './routes'
import { useAfterLoad } from './late'
import { RouteFocusProvider, useRouteFocus } from './useRouteFocus'
import { useScrollToTop } from './useScrollToTop'

/*
 * The footer is below the first screen on every page, so its code arrives after the page has
 * loaded (useAfterLoad), never in the way of the first paint.
 */
const Footer = lazy(() => import('../ui/Footer').then((module) => ({ default: module.Footer })))
/* The film over every page (grain, vignette, the cut between pages) arrives the same way. */
const Film = lazy(() => import('../ui/scene/Film').then((module) => ({ default: module.Film })))

/** The site shell. It needs a router above it (BrowserRouter in main.tsx, MemoryRouter in tests). */
export function App() {
  const routeFocus = useRouteFocus()
  const claimTitle = useDocumentTitle()
  useSmoothScroll()
  useScrollToTop()
  const { pathname } = useLocation()
  const footerMay = useAfterLoad()

  return (
    <RouteFocusProvider value={routeFocus}>
      <RouteTitleProvider value={claimTitle}>
        <CartProvider>
          <SkipLink />
          <div className="shell">
            <Nav />
            <main id="main" tabIndex={-1} className="shell-main">
              <RouteErrorBoundary resetKey={pathname}>
                <AppRoutes />
              </RouteErrorBoundary>
            </main>
            {footerMay && (
              <Suspense fallback={null}>
                <Footer />
              </Suspense>
            )}
          </div>
          {footerMay && (
            <Suspense fallback={null}>
              <Film />
            </Suspense>
          )}
          <Toaster />
        </CartProvider>
      </RouteTitleProvider>
    </RouteFocusProvider>
  )
}
