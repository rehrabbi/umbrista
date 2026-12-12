import { useState } from 'react'
import { useLocation } from 'react-router'
import './Film.css'

/**
 * The film the site is shown on (owner's word, 2026-12-12: "more cinematic"), for the eye only:
 * a vignette over every page, and a cut between pages, where the next page opens
 * from black between letterbox bars. Film.css also brings the focus pull on the pages' headings.
 *
 * Loaded lazily once the first page has loaded (App.tsx), so none of it is in the way of the first
 * paint, and the first page never opens with a cut. The cut is keyed on the path, so each new
 * page plays it once. With reduced motion there is no cut (Film.css). The grain that was here
 * (v1.6.0) is gone at the owner's word: it covered only part of a wide screen, and its edge
 * showed as a line jumping left and right.
 */
export function Film() {
  const { pathname } = useLocation()
  // The path the film first opened on: it never plays a cut.
  const [first] = useState(pathname)
  const cut = pathname !== first
  return (
    <div className="film" aria-hidden="true">
      <div className="film-vignette" />
      {cut && (
        <div key={pathname} className="film-cut">
          <span className="film-cut-bar film-cut-top" />
          <span className="film-cut-bar film-cut-bottom" />
        </div>
      )}
    </div>
  )
}
