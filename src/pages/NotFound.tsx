import { Link } from 'react-router'
import { useRouteTitle } from '../app/routeTitle'
import { Picture } from '../media/Picture'
import { buttonClasses } from '../ui/Button'
import { PageHeading } from '../ui/PageHeading'
import './NotFound.css'

/** The not-found title, claimed by the page itself, so a known prefix (/journal/…) cannot rename it. */
export const NOT_FOUND_TITLE = 'Not found · Umbrista'

/*
 * Not found (the owner's word, 2026-12-20): one lamp left on. The hill street at night, nearly
 * dark, and a single lamp over it whose amber beam falls across the cobbles, lighting the street
 * where it lands and the outlined 404 beneath it. A line says the lamp is still on, and the way back
 * is the bar. The street and the lamp are for the eye only.
 */
export default function NotFound() {
  useRouteTitle(NOT_FOUND_TITLE)
  return (
    <div className="page not-found">
      <div className="not-found-street" aria-hidden="true">
        <Picture name="street-dusk" alt="" className="not-found-photo" />
        <div className="not-found-lit">
          <Picture name="street-dusk" alt="" className="not-found-photo" />
        </div>
        <div className="not-found-beam" />
        <div className="not-found-lamp">
          <span className="not-found-shade" />
        </div>
      </div>
      <p className="not-found-number" aria-hidden="true">
        404
      </p>
      <PageHeading>Nothing down here but the dark.</PageHeading>
      <p className="page-lede">
        Wrong turn after midnight. It happens. One lamp is still on, and the bar is back this way.
      </p>
      <p>
        <Link to="/" className={buttonClasses('primary')}>
          Back to the bar
        </Link>
      </p>
    </div>
  )
}
