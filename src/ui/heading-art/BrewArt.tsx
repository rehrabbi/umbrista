import './BrewArt.css'

/** Brew your own: the letters fill like a cup, espresso first and then the milk. */
export function BrewArt() {
  return (
    <span className="brew-cup-type">
      <span className="brew-fill brew-espresso">Brew</span>
      <span className="brew-fill brew-milk">your own</span>
    </span>
  )
}
