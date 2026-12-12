import { ArtLetters } from '../PageHeading'
import './MenuArt.css'

/** Menu: a café letterboard, its letters pressed in one at a time, the count of the night beneath. */
export function MenuArt({ coffees, snacks }: { coffees: number; snacks: number }) {
  return (
    <span className="menu-board">
      <span className="board-word">
        <ArtLetters text="Menu" crooked />
      </span>
      <span className="board-small">
        <ArtLetters text={`${coffees} coffees · ${snacks} small things`} crooked />
      </span>
    </span>
  )
}
