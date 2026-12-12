import { Link } from 'react-router'
import { useRouteTitle } from '../app/routeTitle'
import { buttonClasses } from '../ui/Button'
import { PageHeading } from '../ui/PageHeading'
import './NotFound.css'

/** The not-found title, claimed by the page itself, so a known prefix (/journal/…) cannot rename it. */
export const NOT_FOUND_TITLE = 'Not found · Umbrista'

export default function NotFound() {
  useRouteTitle(NOT_FOUND_TITLE)
  return (
    <div className="page not-found">
      {/* A lamp on its wire, swinging slowly over the dark; for the eye only (NotFound.css). */}
      <svg className="not-found-lamp" viewBox="0 0 200 420" aria-hidden="true">
        <defs>
          <linearGradient id="lamp-fall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f4a13a" stopOpacity="0.4" />
            <stop offset="1" stopColor="#f4a13a" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M30 308 L-90 420 H290 L170 308 Z" fill="url(#lamp-fall)" />
        <line x1="100" y1="0" x2="100" y2="250" className="lamp-wire" />
        <path d="M60 250 h80 l30 60 h-140 z" className="lamp-shade" />
        <circle cx="100" cy="316" r="16" className="lamp-bulb" />
      </svg>
      <p className="not-found-number" aria-hidden="true">
        404
      </p>
      <PageHeading>Nothing down here but the dark.</PageHeading>
      <p className="page-lede">Wrong turn after midnight. It happens. The lamps are back this way.</p>
      <p>
        <Link to="/" className={buttonClasses('primary')}>
          Back to the bar
        </Link>
      </p>
    </div>
  )
}
