import type { JournalPost } from './types'

function Body() {
  return (
    <>
      <p>
        Calvessa’s trams run all night. The Night Line climbs from the ferry quay to the top of the hill every twenty
        minutes, and stops at Lanternas, twenty steps from our door.
      </p>
      <p>
        People still call the 02:40 the last tram. It is not. Another comes at 03:00, and another after that. But the
        02:40 is the one you catch when you mean to go home.
      </p>
      <p>
        So the double espresso on our menu is called Last Tram. Short, dark and steady. It takes about as long to
        drink as the tram takes to come up the hill.
      </p>
      <p>We close at 03:00 café time. Nobody will hurry you before then.</p>
    </>
  )
}

export const theLastTram: JournalPost = {
  slug: 'the-last-tram',
  title: 'The last tram is not the last',
  date: '2026-11-14',
  summary: 'The Night Line runs until morning. Our double espresso is named after the one people catch home.',
  Body,
}
