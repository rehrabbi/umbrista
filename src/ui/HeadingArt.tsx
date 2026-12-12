import type { CSSProperties } from 'react'
import './HeadingArt.css'

/*
 * The drawn page headings: each page's title set and moved the way the page reads (a letterboard
 * for the menu, letters that fill like a cup for brewing, a skyline whose windows come on for the
 * story, a climb to the lamp for the visit, ink for the journal, a reserved card for a table).
 * They are drawn for the eye only: PageHeading keeps the title itself as text for assistive
 * technology and hides the drawing from it. The CSS plays each one once as the page opens, only
 * with motion allowed; with reduced motion the finished design is simply there.
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>

/**
 * A letterboard's letters never sit quite straight. A small tilt and lift from each letter's place,
 * the same on every visit.
 */
const tilt = (i: number) => `${(((i * 5) % 9) - 4) * 0.45}deg`
const lift = (i: number) => `${(((i * 53) % 7) - 3) * 0.01}em`

/** One span per character, each told its place (--i) so the CSS can stagger them. */
function Letters({ text, crooked = false }: { text: string; crooked?: boolean }) {
  return [...text].map((ch, i) => {
    const style: Vars = { '--i': i }
    if (crooked) Object.assign(style, { '--tilt': tilt(i), '--lift': lift(i) })
    return (
      <span key={i} className={ch === '·' ? 'art-l art-dot' : 'art-l'} style={style}>
        {ch}
      </span>
    )
  })
}

/** Menu: a café letterboard, its letters pressed in one at a time, the count of the night beneath. */
export function MenuArt({ coffees, snacks }: { coffees: number; snacks: number }) {
  return (
    <span className="menu-board">
      <span className="board-word">
        <Letters text="Menu" crooked />
      </span>
      <span className="board-small">
        <Letters text={`${coffees} coffees · ${snacks} small things`} crooked />
      </span>
    </span>
  )
}

/** Brew your own: the letters fill like a cup, espresso first and then the milk. */
export function BrewArt() {
  return (
    <span className="brew-cup-type">
      <span className="brew-fill brew-espresso">Brew</span>
      <span className="brew-fill brew-milk">your own</span>
    </span>
  )
}

/** Story: dusk falls on a skyline of letters, and the city's windows come on. */
export function StoryArt() {
  return (
    <span className="story-city">
      <span className="city-base">Story</span>
      <span className="city-lit city-a">Story</span>
      <span className="city-lit city-b">Story</span>
      <span className="city-lit city-c">Story</span>
      <span className="city-line">A city that stays up</span>
    </span>
  )
}

/** How warm each letter of VISIT is under the lamp over the S, halfway up. */
const WARMTH = [0.24, 0.62, 1, 0.62, 0.24]

/** Visit: the letters climb the hill, and halfway up the orange lamp comes on. */
export function VisitArt() {
  return (
    <span className="visit-hill">
      <svg className="hill-street" viewBox="0 0 100 10" preserveAspectRatio="none">
        <line x1="0" y1="10" x2="100" y2="0" vectorEffect="non-scaling-stroke" />
      </svg>
      {[...'Visit'].map((ch, i) => (
        <span key={i} className="art-l" style={{ '--i': i, '--warm': WARMTH[i] } as Vars}>
          {ch}
          {i === 2 && (
            <span className="hill-lamp">
              <span className="lamp-bulb" />
              <span className="lamp-cone" />
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

/** Journal: the word written by hand in ink, then a note typed beneath it, after closing. */
export function JournalArt() {
  return (
    <span className="journal-ink-art">
      <svg className="journal-ink" viewBox="0 0 432 132">
        <text x="2" y="122" textLength="426" lengthAdjust="spacing">
          {[...'JOURNAL'].map((ch, i) => (
            <tspan key={i} style={{ '--i': i } as Vars}>
              {ch}
            </tspan>
          ))}
        </text>
      </svg>
      <span className="journal-note">
        <span className="note-words">
          <Letters text="Notes from behind the counter" />
        </span>
        <span className="note-time">02:47</span>
        <span className="note-caret" />
      </span>
    </span>
  )
}

/** Reserve a table: the reserved card stands up on the table, and a candle is lit beside it. */
export function ReserveArt() {
  return (
    <span className="reserve-table">
      <span className="reserve-card">
        <span className="card-big">Reserve</span>
        <span className="card-sub">a table</span>
        <span className="card-mark">Umbrista</span>
      </span>
      <span className="reserve-candle" />
    </span>
  )
}
