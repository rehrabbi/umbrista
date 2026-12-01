import type { JournalPost } from './types'

function Body() {
  return (
    <>
      <p>
        Most of Calvessa’s street lamps are white now. A few on the hill still burn the old sodium orange, a light that
        turns rain into copper and makes everyone look as if they have stayed out too late.
      </p>
      <p>
        We kept one. It hangs over table four, low enough to read by, and it is the only warm colour in the room.
        Everything else is ink and glass.
      </p>
      <p>
        Sodium light is nearly one colour. Under it, coffee looks darker and crema looks like brass. We tasted every
        drink on the menu under that lamp before it went on the board, because that is where you will drink it.
      </p>
      <p>
        If you want the lamp, ask for table four. If you want the window, ask for table one. Both are good places to
        watch the fog come up the street.
      </p>
    </>
  )
}

export const theLamp: JournalPost = {
  slug: 'the-lamp',
  title: 'Why the light is orange',
  date: '2026-11-21',
  summary: 'A few of the old sodium lamps still burn on the hill. We kept one, and built the room around it.',
  Body,
}
