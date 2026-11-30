import { createContext, useContext, useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { titleFor } from './titles'

/** A title a page has claimed, and the path it claimed it on. */
interface OwnedTitle {
  pathname: string
  title: string
}

type ClaimTitle = (owned: OwnedTitle | null) => void

const RouteTitleContext = createContext<ClaimTitle | null>(null)
export const RouteTitleProvider = RouteTitleContext.Provider

/**
 * The shell's half: sets the document title for the current path, from `titleFor`, unless the page
 * on that path has claimed its own (a journal post, or a not-found page under a known prefix).
 * A claim made on another path is ignored, so a page that is leaving never names the next one.
 * Provide the returned function with `RouteTitleProvider`.
 */
export function useDocumentTitle(): ClaimTitle {
  const { pathname } = useLocation()
  const [owned, setOwned] = useState<OwnedTitle | null>(null)

  useEffect(() => {
    document.title = owned?.pathname === pathname ? owned.title : titleFor(pathname)
  }, [pathname, owned])

  return setOwned
}

/** The page's half: claims `title` as the document title while it is shown on the current path. */
export function useRouteTitle(title: string): void {
  const claim = useContext(RouteTitleContext)
  const { pathname } = useLocation()

  useEffect(() => {
    if (!claim) return
    claim({ pathname, title })
    return () => claim(null)
  }, [claim, pathname, title])
}
