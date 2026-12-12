import { useState } from 'react'
import { useLocation } from 'react-router'
import './Film.css'

/**
 * The film the site is shown on (owner's word, 2026-12-12: "more cinematic"), for the eye only:
 * a fine grain and a vignette over every page, and a cut between pages, where the next page opens
 * from black between letterbox bars. Film.css also brings the focus pull on the pages' headings.
 *
 * Loaded lazily once the first page has loaded (App.tsx), so none of it is in the way of the first
 * paint, and the first page never opens with a cut. The grain is an SVG drawing, moved only by
 * transforms; the cut is keyed on the path, so each new page plays it once. With reduced motion
 * the grain stands still and there is no cut (Film.css).
 */
export function Film() {
  const { pathname } = useLocation()
  // The path the film first opened on: it never plays a cut.
  const [first] = useState(pathname)
  const cut = pathname !== first
  return (
    <div className="film" aria-hidden="true">
      <svg className="film-grain" width="100%" height="100%">
        <filter id="film-grain-noise">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#film-grain-noise)" />
      </svg>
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
