import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { Landing } from '../pages/Landing'

// Every page except the landing page is its own chunk, fetched when the visitor first goes there.
// The landing page ships with the first bundle; its hero frames load after first paint.
const PAGES = {
  menu: () => import('../pages/Menu'),
  brew: () => import('../pages/Brew'),
  story: () => import('../pages/Story'),
  visit: () => import('../pages/Visit'),
  journal: () => import('../pages/Journal'),
  journalPost: () => import('../pages/JournalPost'),
  reserve: () => import('../pages/Reserve'),
  order: () => import('../pages/Order'),
  join: () => import('../pages/Join'),
  privacy: () => import('../pages/Privacy'),
  staff: () => import('../pages/Staff'),
  notFound: () => import('../pages/NotFound'),
} as const

export type PageKey = keyof typeof PAGES

const Menu = lazy(PAGES.menu)
const Brew = lazy(PAGES.brew)
const Story = lazy(PAGES.story)
const Visit = lazy(PAGES.visit)
const Journal = lazy(PAGES.journal)
const JournalPost = lazy(PAGES.journalPost)
const Reserve = lazy(PAGES.reserve)
const Order = lazy(PAGES.order)
const Join = lazy(PAGES.join)
const Privacy = lazy(PAGES.privacy)
const Staff = lazy(PAGES.staff)
const NotFound = lazy(PAGES.notFound)

/** The page chunk a path opens, matching the routes below; none for the landing page, which ships in the first bundle. */
export function pageFor(pathname: string): PageKey | undefined {
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) return undefined
  const [first, second] = parts
  if (first === 'journal') return parts.length === 1 ? 'journal' : parts.length === 2 && second ? 'journalPost' : 'notFound'
  if (parts.length > 1) return 'notFound'
  const single: Record<string, PageKey> = {
    menu: 'menu',
    brew: 'brew',
    story: 'story',
    visit: 'visit',
    reserve: 'reserve',
    order: 'order',
    join: 'join',
    privacy: 'privacy',
    staff: 'staff',
  }
  return single[first!] ?? 'notFound'
}

/**
 * Start fetching the page the visitor opened as soon as the first bundle runs, rather than when
 * React first renders and asks for it: on a slow phone that is the difference between the page's
 * code arriving with the first paint or after it. A failure here is ignored; the route's own
 * lazy import asks again and reports it.
 */
export function preloadPage(pathname: string): void {
  const key = pageFor(pathname)
  if (key) PAGES[key]().catch(() => undefined)
}

function LoadingLine() {
  return (
    <p role="status" className="route-loading">
      Lighting the lamps.
    </p>
  )
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingLine />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/brew" element={<Brew />} />
        <Route path="/story" element={<Story />} />
        <Route path="/visit" element={<Visit />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/journal/:slug" element={<JournalPost />} />
        <Route path="/reserve" element={<Reserve />} />
        <Route path="/order" element={<Order />} />
        <Route path="/join" element={<Join />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/staff" element={<Staff />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}
