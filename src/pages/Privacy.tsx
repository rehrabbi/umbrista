import { useId, type ReactNode } from 'react'
import { CART_KEY } from '../cart/cartStore'
import { PageHeading } from '../ui/PageHeading'
import './Privacy.css'

const ISSUES = 'https://github.com/rehrabbi/umbrista/issues'

/** A titled part of the notice: a region named by its heading, so it can be found by name. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="privacy-part">
      <h2 id={headingId} className="privacy-heading">
        {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * The privacy notice: what is stored, where, for how long, that nothing tracks anyone, and how to
 * ask for data to be seen or deleted. It is a true notice for a demo site, so it says so first.
 */
export default function Privacy() {
  return (
    <div className="page privacy">
      <PageHeading>Privacy</PageHeading>
      <p className="page-lede">
        Umbrista is a portfolio project for an invented café. Nothing here is for sale. The forms still save what
        you type, so this page says exactly what is kept, where, and for how long.
      </p>

      <Part title="What is stored">
        <p>
          Reservations, orders and sign-ups are stored as described below once those features are live. Until then,
          nothing you do on this site is stored anywhere but your own browser.
        </p>
        <dl className="privacy-list">
          <dt>Reservations</dt>
          <dd>The night, the time, the party size, your name, and the phone number or email you give.</dd>
          <dt>Orders</dt>
          <dd>What you ordered, the pickup time, your name, your phone number, and the order code.</dd>
          <dt>Sign-ups</dt>
          <dd>The email address you give to join the list, and nothing else.</dd>
          <dt>Staff sessions</dt>
          <dd>
            When someone signs in to the staff page, or tries its demo, a random session code in a cookie that scripts
            cannot read. It identifies the session, not you.
          </dd>
          <dt>Your cart</dt>
          <dd>
            Your order-ahead cart is kept in this tab’s session storage, under <code>{CART_KEY}</code>, until the tab
            is closed. It holds what you chose to order, never who you are, and it is never sent anywhere until you
            place the order.
          </dd>
        </dl>
      </Part>

      <Part title="Where it is kept">
        <p>
          In two places only: Neon (the database) and Vercel (hosting and serverless functions). Your browser talks to
          the site’s own functions, never to the database. Nothing is sent to third parties.
        </p>
      </Part>

      <Part title="How long it is kept">
        <dl className="privacy-list">
          <dt>Reservations and orders</dt>
          <dd>Deleted 30 days after their night.</dd>
          <dt>Sign-ups</dt>
          <dd>Kept until you ask for them to be deleted.</dd>
          <dt>Staff sessions</dt>
          <dd>7 days.</dd>
          <dt>Demo sessions</dt>
          <dd>2 hours.</dd>
          <dt>Your cart</dt>
          <dd>Until you close the tab.</dd>
        </dl>
      </Part>

      <Part title="No analytics, no trackers">
        <p>
          No analytics, no trackers and no advertising. No pixels, no fingerprinting, and no cookies but the staff
          session above. The fonts and every image are served from this site.
        </p>
      </Part>

      <Part title="Seeing or deleting your data">
        <p>
          To see what is kept about you, or to have it deleted, open an{' '}
          <a href={ISSUES} rel="noreferrer">
            issue on the public repository
          </a>{' '}
          and say what you would like done.
        </p>
        <p className="privacy-warning">
          Do not put your name, phone number, email address or any other personal detail in the issue. Issues are
          public. Describe a booking or an order by its night and time, and ask for a private way to get in touch. The
          café will confirm it is yours another way before anything is shown or deleted.
        </p>
      </Part>
    </div>
  )
}
