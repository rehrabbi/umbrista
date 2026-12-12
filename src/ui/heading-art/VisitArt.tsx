import type { ArtVars } from '../PageHeading'
import './VisitArt.css'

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
        <span key={i} className="art-l" style={{ '--i': i, '--warm': WARMTH[i] } as ArtVars}>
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
