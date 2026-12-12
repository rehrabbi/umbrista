import { ArtLetters, type ArtVars } from '../PageHeading'
import './JournalArt.css'

/** Journal: the word written by hand in ink, then a note typed beneath it, after closing. */
export function JournalArt() {
  return (
    <span className="journal-ink-art">
      <svg className="journal-ink" viewBox="0 0 432 132">
        <text x="2" y="122" textLength="426" lengthAdjust="spacing">
          {[...'JOURNAL'].map((ch, i) => (
            <tspan key={i} style={{ '--i': i } as ArtVars}>
              {ch}
            </tspan>
          ))}
        </text>
      </svg>
      <span className="journal-note">
        <span className="note-words">
          <ArtLetters text="Notes from behind the counter" />
        </span>
        <span className="note-time">02:47</span>
        <span className="note-caret" />
      </span>
    </span>
  )
}
