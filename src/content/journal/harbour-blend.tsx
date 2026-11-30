import { Link } from 'react-router'
import type { JournalPost } from './types'

function Body() {
  return (
    <>
      <p>
        Harbour is the house blend: coffee from Brazil and Colombia, tasting of cocoa and toasted hazelnut. It is in
        every cup unless you ask for something else.
      </p>
      <p>
        Lia roasts it on Tuesday mornings, the one morning all three of us are awake. The fog is usually still down by
        the water then, and the roaster’s smoke goes out into it and disappears.
      </p>
      <p>
        Fresh coffee is restless for a few days. By Friday it has settled, and by Saturday it is at its best. That was
        never a plan. It is only how the week turned out.
      </p>
      <p>
        If you like a brighter cup, there is Sidamo from Ethiopia, bergamot and apricot. If you would like to sleep
        later, there is a decaf. Both are on <Link to="/brew">Brew your own</Link>.
      </p>
    </>
  )
}

export const harbourBlend: JournalPost = {
  slug: 'harbour-blend',
  title: 'The house blend, in the fog',
  date: '2026-11-07',
  summary: 'How Harbour came to taste of cocoa and hazelnut, and why it is roasted on Tuesdays.',
  Body,
}
