import { Link } from 'react-router'
import type { JournalPost } from './types'

function Body() {
  return (
    <>
      <p>
        We do not have an opening date yet. We have an opening hour: whenever the sun goes down over the harbour. This
        week that is a little after five.
      </p>
      <p>
        Teo set the grinder for the Harbour blend on Monday, then again on Tuesday, then a third time when the fog came
        in and the beans drank the damp. Coffee notices the weather before we do.
      </p>
      <p>
        Amaro baked custard tarts four nights running, until the tops burnt the way he wanted: dark at the edges, never
        bitter. We ate the ones that were not right. Nobody complained.
      </p>
      <p>
        The lamp over the door has a new bulb, the old sodium kind, the orange one. You will see it from the tram stop.
      </p>
      <p>
        When we open, the list hears first. If you would like to be told, <Link to="/join">join the list</Link>. One
        note on the night, then quiet.
      </p>
    </>
  )
}

export const firstNight: JournalPost = {
  slug: 'first-night',
  title: 'Before the first night',
  date: '2026-11-28',
  summary: 'The grinder is set, the tarts are burnt properly, and the lamp over the door has a new bulb.',
  Body,
}
