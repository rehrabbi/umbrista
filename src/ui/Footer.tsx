import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { OpeningTime } from '../time/OpeningTime'
import { HonestyNote } from './HonestyNote'
import './Footer.css'

type Vars = CSSProperties & Record<`--${string}`, string | number>

/** The way on from any page: the last call (owner's word, 2026-12-12). */
const NEXT = [
  { to: '/menu', label: 'The menu', note: 'Nine coffees, three small things' },
  { to: '/brew', label: 'Brew your own', note: 'Beans, roast, pull and milk, your way' },
  { to: '/reserve', label: 'Reserve a table', note: 'Any night, from sunset until 03:00' },
  { to: '/join', label: 'Join the list', note: 'Your address on the list, and no email, ever' },
] as const

/** How far each letter of the name drips as the page ends, 1 being its own height. */
const DRIP = [1.35, 1.8, 1.15, 1.6, 1.95, 1.25, 1.7, 1.45]

/**
 * The footer: the last call. The ways on, each a whole row in the display type, step in from
 * alternate sides as the footer comes up, and fill with the lamp's orange from the bottom, like a
 * cup, when pointed at or focused. Then the small print, and the café's name across the whole
 * width, whose letters drip down, each its own length, as the page reaches its end (Footer.css).
 * With reduced motion, or where the browser cannot tie motion to the scroll, it is all simply in
 * its finished place.
 */
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-call">
          <p className="footer-call-mark">Last call</p>
          <OpeningTime className="footer-hours" />
        </div>
        <nav aria-label="Last call">
          <ol className="footer-next">
            {NEXT.map(({ to, label, note }, index) => (
              <li key={to} style={{ '--i': index } as Vars}>
                <Link to={to} className="footer-row">
                  <span className="footer-row-number" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="footer-row-label">{label}</span>
                  <span className="footer-row-note" aria-hidden="true">
                    {note}
                  </span>
                  <span className="footer-row-arrow" aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <div className="footer-fine">
          <HonestyNote />
          <ul className="footer-links">
            <li>
              <Link to="/privacy">Privacy</Link>
            </li>
            <li>
              <a href="https://github.com/rehrabbi/umbrista" rel="noopener">
                Source code
              </a>
            </li>
            <li>
              <Link to="/staff" className="footer-quiet">
                Staff
              </Link>
            </li>
          </ul>
          <p className="footer-credit">Designed and built by Jireh Rabbi R. Bernardo</p>
        </div>
      </div>
      <p className="footer-name" aria-hidden="true">
        {[...'UMBRISTA'].map((letter, index) => (
          <span key={index} className="footer-name-letter" style={{ '--drip': DRIP[index] } as Vars}>
            {letter}
          </span>
        ))}
      </p>
    </footer>
  )
}
