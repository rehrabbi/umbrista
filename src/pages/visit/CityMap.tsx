import { useId } from 'react'
import './CityMap.css'

/*
 * Lower Calvessa around the café, drawn in the page: the harbour, the streets up the hill, the Night
 * Line tram and the café under its lamp. No tiles and no requests; every colour is a theme token, so
 * it follows night and day. The drawing is one image to assistive technology, named and described
 * by its caption, which says everything the drawing does.
 *
 * Every label sits beside what it names, clear of the other labels and of every line, at the size
 * it has on a 375 px phone (20 units, about 11.4 px there; widths taken as 0.58 em a letter).
 * Rua das Lanternas is y = 280 - 0.2x; its label runs parallel to it, 10 units above. The minor
 * labels are hidden on a phone, where the caption carries them.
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
        <path className="map-water" d="M0 346C120 340 220 352 320 348S500 354 600 344V400H0Z" />
        <path className="map-quay" d="M150 324h26v62h-26Z" />
        <g className="map-streets">
          <path d="M120 70C250 50 400 40 600 30" />
          <path d="M520 176L560 34" />
          <path d="M40 316L54 269" />
        </g>
        <path className="map-street-main" d="M0 318C150 312 300 322 600 314" />
        <path className="map-street-main" d="M0 280L600 160" />
        <path className="map-steps" d="M163 318L200 240" />
        <path className="map-tram" d="M182 318C260 300 320 250 360 208C370 170 420 110 520 60" />
        <g className="map-stop">
          <circle cx="182" cy="318" r="5" />
          <circle cx="360" cy="208" r="5" />
          <circle cx="520" cy="60" r="5" />
        </g>
        <circle className="map-glow" cx="440" cy="192" r="22" />
        <circle className="map-cafe" cx="440" cy="192" r="7" />
        <g className="map-label">
          <text x="420" y="244" className="map-label-cafe">
            Umbrista
          </text>
          <text x="232" y="198">
            Lanternas
          </text>
          <text transform="translate(14 268) rotate(-11.3)">Rua das Lanternas</text>
          <text x="278" y="132" className="map-label-tram">
            Night Line
          </text>
          <text x="186" y="372">
            Ferry quay
          </text>
          <text x="156" y="292" textAnchor="end" className="map-label-minor">
            Escadinhas
          </text>
          <text x="156" y="306" textAnchor="end" className="map-label-minor">
            do Farol
          </text>
          <text x="8" y="338" className="map-label-minor">
            Largo da Maré
          </text>
          <text x="400" y="385" className="map-label-minor map-label-water">
            HARBOUR
          </text>
        </g>
        <g className="map-north" transform="translate(36 52)">
          <path d="M0-18L7 6L0 1L-7 6Z" />
          <text x="0" y="28">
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
          crosses the hill above the waterfront. Umbrista, marked with a lamp, is on it, a little east of the Lanternas
          stop of the Night Line tram, which climbs from the ferry quay to the top of the hill. On foot from the quay,
          the Escadinhas do Farol steps lead straight up to Rua das Lanternas; at the top of the steps, turn east
          (right) along Rua das Lanternas and walk a short way to the café under the lamp. Largo da Maré, where you
          can park, is on the waterfront to the west.
        </p>
      </figcaption>
    </figure>
  )
}
