import { useId } from 'react'
import './CityMap.css'

/**
 * Lower Calvessa around the café, drawn in the page: the harbour, the streets up the hill, the Night
 * Line tram and the café under its lamp. No tiles and no requests; every colour is a theme token, so
 * it follows night and day. The drawing is one image to assistive technology, named and described
 * by its caption, which says everything the drawing does.
 */
export function CityMap() {
  const nameId = useId()
  const descriptionId = useId()
  return (
    <figure className="city-map">
      <svg
        viewBox="0 0 600 400"
        role="img"
        aria-labelledby={nameId}
        aria-describedby={descriptionId}
        className="city-map-drawing"
      >
        <path className="map-water" d="M0 312C90 300 170 322 260 314S450 336 600 318V400H0Z" />
        <path className="map-quay" d="M184 310h24v52h-24Z" />
        <g className="map-streets">
          <path d="M60 210C140 200 220 150 280 96" />
          <path d="M280 96C360 80 460 70 600 54" />
          <path d="M440 298C450 240 470 190 486 140" />
          <path d="M120 262C90 240 70 226 60 210" />
        </g>
        <path className="map-street-main" d="M0 296C120 284 260 300 380 298S520 300 600 292" />
        <path className="map-street-main" d="M120 262C200 222 300 186 400 168S520 132 600 118" />
        <path className="map-steps" d="M196 304L250 216" />
        <path className="map-tram" d="M196 306C240 262 290 214 330 194S470 110 560 58" />
        <g className="map-stop">
          <circle cx="196" cy="306" r="5" />
          <circle cx="330" cy="194" r="5" />
          <circle cx="560" cy="58" r="5" />
        </g>
        <circle className="map-glow" cx="372" cy="174" r="28" />
        <circle className="map-cafe" cx="372" cy="174" r="7" />
        <g className="map-label">
          <text x="386" y="156" className="map-label-cafe">
            Umbrista
          </text>
          <text x="286" y="222">
            Lanternas
          </text>
          <text x="448" y="130" transform="rotate(-12 448 130)">
            Rua das Lanternas
          </text>
          <text x="470" y="100" transform="rotate(-28 470 100)" className="map-label-tram">
            Night Line
          </text>
          <text x="214" y="352">Ferry quay</text>
          <text x="258" y="270" transform="rotate(-58 258 270)">
            Escadinhas do Farol
          </text>
          <text x="12" y="282">
            Largo da Maré
          </text>
          <text x="40" y="372" className="map-label-water">
            HARBOUR
          </text>
        </g>
        <g className="map-north" transform="translate(40 48)">
          <path d="M0-18L7 6L0 1L-7 6Z" />
          <text x="0" y="26">
            N
          </text>
        </g>
      </svg>
      <figcaption className="city-map-caption">
        <p id={nameId} className="city-map-name">
          A map of lower Calvessa, around Umbrista.
        </p>
        <p id={descriptionId}>
          North is up. The harbour runs along the bottom, with the ferry quay reaching into it. Rua das Lanternas
          crosses the hill above the waterfront. Umbrista, marked with a lamp, is on it, beside the Lanternas stop of the
          Night Line tram, which climbs from the ferry quay to the top of the hill. From the quay, the Escadinhas do
          Farol steps lead straight up to Rua das Lanternas. Largo da Maré, where you can park, is on the waterfront to
          the west.
        </p>
      </figcaption>
    </figure>
  )
}
