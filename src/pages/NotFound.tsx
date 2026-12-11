import { Link } from 'react-router'
import { useRouteTitle } from '../app/routeTitle'
import { buttonClasses } from '../ui/Button'
import { PageHeading } from '../ui/PageHeading'

/** The not-found title, claimed by the page itself, so a known prefix (/journal/…) cannot rename it. */
export const NOT_FOUND_TITLE = 'Not found · Umbrista'

export default function NotFound() {
  useRouteTitle(NOT_FOUND_TITLE)
  return (
    <div className="page">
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
