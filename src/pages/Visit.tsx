import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cafeNight, openingWindow } from '../../shared/hours'
import { cafeClock } from '../time/OpeningTime'
import { useNow } from '../time/useNow'
import { buttonClasses } from '../ui/Button'
import { VisitArt } from '../ui/heading-art/VisitArt'
import { PageHeading } from '../ui/PageHeading'
import { CityMap } from './visit/CityMap'
import './Visit.css'

/** A titled part of the page: a region named by its heading. */
function Part({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={['visit-part', className].filter(Boolean).join(' ')}>
      <h2 id={headingId} className="visit-heading">
        {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * Tonight's whole window, on the café's clock, said the way the hour calls for: when it will open,
 * or, once it has, since when. After midnight, tonight is the night that began yesterday.
 */
function TonightsHours() {
  const now = useNow()
  const { opens, closes } = openingWindow(cafeNight(now))
  const opening = <time dateTime={opens.toISOString()}>{cafeClock(opens)}</time>
  const closing = <time dateTime={closes.toISOString()}>{cafeClock(closes)}</time>
  if (now.getTime() >= opens.getTime()) {
    return (
      <p className="visit-hours visit-now">
        Open tonight since {opening}, until {closing} café time.
      </p>
    )
  }
  return (
    <p className="visit-hours">
      Tonight we open at {opening} and close at {closing} café time.
    </p>
  )
}

/** Where the café is, when it is open tonight, a map of the streets around it, and the ways there. */
export default function Visit() {
  return (
    <div className="page visit">
      <PageHeading art={<VisitArt />}>Visit</PageHeading>
      <p className="page-lede">Halfway up the hill from the harbour, under the orange lamp.</p>

      <div className="visit-facts">
        <Part title="Where">
          <address className="visit-address">
            Umbrista
            <br />
            Rua das Lanternas 14
            <br />
            Calvessa
          </address>
          <p className="visit-note">Lantern Street, if you ask a tram driver.</p>
        </Part>

        <Part title="Tonight">
          <TonightsHours />
          <p className="visit-note">
            We open at Calvessa’s sunset, so the hour moves with the year: earliest in December, latest in June. We
            always close at 03:00. Café time is Calvessa’s clock, which may not be yours.
          </p>
          <p>
            <Link to="/reserve" className={buttonClasses('secondary')}>
              Reserve a table
            </Link>
          </p>
        </Part>
      </div>

      <CityMap />

      <Part title="Getting here">
        <ul className="visit-ways">
          <li>
            By tram: the Night Line runs all night, every twenty minutes, from the ferry quay to the top of the hill.
            Get off at Lanternas. We are twenty steps along, on the same side.
          </li>
          <li>
            On foot from the ferry quay: climb the Escadinhas do Farol, the lighthouse steps, then turn right along Rua
            das Lanternas a short way, to the lamp. About eight minutes, nearly all of it uphill.
          </li>
          <li>
            By car: Rua das Lanternas is too narrow to stop in. Park on Largo da Maré, by the water, walk along to the
            ferry quay and take the tram one stop up.
          </li>
          <li>
            Step-free: the Night Line’s low-floor trams stop level with the pavement at Lanternas, and our door has no
            step.
          </li>
        </ul>
      </Part>
    </div>
  )
}
