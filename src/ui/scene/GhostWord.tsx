import './GhostWord.css'

/**
 * A word far larger than the screen, outlined in the lamp's orange, set behind a page for the eye
 * only (GhostWord.css). `side` puts it down the empty right side of a narrow page, standing on its
 * end; `edge` stands it the same way at the right edge of a wide page whose text keeps to the
 * left; `behind` lays it across the part it sits in. Changing the word (Brew's method) replays its
 * arrival. It is never read out: everything it says is said in the page's own text.
 */
export function GhostWord({ word, place = 'side' }: { word: string; place?: 'side' | 'edge' | 'behind' }) {
  return (
    <span key={word} className={`ghost-word ghost-${place}`} aria-hidden="true">
      {word}
    </span>
  )
}
