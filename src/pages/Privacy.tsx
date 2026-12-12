import { useId, type ReactNode } from 'react'
import { CART_KEY } from '../cart/cartStore'
import { PageHeading } from '../ui/PageHeading'
import { GhostWord } from '../ui/scene/GhostWord'
import './Privacy.css'

const ISSUES = 'https://github.com/rehrabbi/umbrista/issues'
const VERCEL_PRIVACY = 'https://vercel.com/legal/privacy-policy'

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
      <GhostWord word="Kept close" place="edge" />
      <PageHeading>Privacy</PageHeading>
      <p className="page-lede">
        Umbrista is a portfolio project for an invented café. Nothing here is for sale. The forms save what you type,
        so this page says exactly what is kept, where, and for how long.
      </p>

      <Part title="What is stored">
        <p>
          Reservations, orders, sign-ups, sessions and rate limits are stored as described below.
        </p>
        <dl className="privacy-list">
          <dt>Reservations</dt>
          <dd>The night, the time, the party size, your name, your phone number, and the reservation code.</dd>
          <dt>Orders</dt>
          <dd>What you ordered, the pickup time, your name, your phone number, and the order code.</dd>
          <dt>Sign-ups</dt>
          <dd>The email address you give to join the list, and when you joined. Nothing else.</dd>
          <dt>Staff accounts</dt>
          <dd>
            For each member of staff, their name, email address and a bcrypt hash of their password, never the password
            itself, kept until the account is removed.
          </dd>
          <dt>Staff and demo sessions</dt>
          <dd>
            When someone signs in to the staff page, or tries its demo, a random session code in a cookie that scripts
            cannot read. It tells the server which session it is, and for a staff session which staff member signed
            in. The code itself carries no personal data. A demo session belongs to no one: it needs no account, holds
            no personal data and shows only invented records.
          </dd>
          <dt>Staff actions</dt>
          <dd>
            When staff seat a table or mark an order ready or collected, which staff member changed it and when. This is
            kept as long as the reservation or order itself.
          </dd>
          <dt>Rate limits</dt>
          <dd>
            To keep the forms from being flooded, the server counts requests from each network. It never stores your
            IP address. It keeps a one-way keyed hash of it instead (HMAC-SHA-256, with a secret kept on the server;
            for IPv6, of your /64 network), which cannot be turned back into the address without that secret.
            Sign-in attempts on the staff page are also counted per email address, stored only as a one-way keyed
            hash of it.
          </dd>
          <dt>Repeat protection</dt>
          <dd>
            So that sending a form twice books one table or places one order, each form sends a random key with what you
            typed. The server keeps that key, its reply (such as your code), and a one-way keyed hash of what was sent,
            never the details themselves.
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
          In Neon (the database) and Vercel (hosting and serverless functions). Your browser talks to the site’s own
          functions, never to the database. Vercel, as the host, also keeps short-lived request logs under its own
          policy; see{' '}
          <a href={VERCEL_PRIVACY} rel="noreferrer">
            Vercel’s privacy policy
          </a>
          . Nothing is sent to any other third party.
        </p>
      </Part>

      <Part title="How long it is kept">
        <p>Every night after closing, a scheduled job deletes whatever has passed these limits.</p>
        <dl className="privacy-list">
          <dt>Reservations and orders</dt>
          <dd>Deleted 30 days after their night.</dd>
          <dt>Sign-ups</dt>
          <dd>Kept until you ask for them to be deleted.</dd>
          <dt>Staff sessions</dt>
          <dd>Stop working after 7 days, then deleted by the next nightly run.</dd>
          <dt>Demo sessions</dt>
          <dd>Stop working after 2 hours, then deleted by the next nightly run.</dd>
          <dt>Rate limits</dt>
          <dd>Kept for at least 24 hours, then deleted by the next nightly run, so never more than two days.</dd>
          <dt>Repeat protection</dt>
          <dd>Kept for at least 24 hours, then deleted by the next nightly run, so never more than two days.</dd>
          <dt>Your cart</dt>
          <dd>Until you close the tab.</dd>
        </dl>
      </Part>

      <Part title="No analytics, no trackers">
        <p>
          No analytics, no trackers and no advertising. No pixels, no fingerprinting, and no cookies but the session
          cookie above. The fonts and every image are served from this site.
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
