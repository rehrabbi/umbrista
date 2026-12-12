import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Picture } from '../media/Picture'
import { buttonClasses } from '../ui/Button'
import { StoryArt } from '../ui/heading-art/StoryArt'
import { PageHeading } from '../ui/PageHeading'
import './Story.css'

const PEOPLE: readonly { name: string; role: string; line: string }[] = [
  {
    name: 'Teo Vale',
    role: 'Opened the bar. Behind the counter most nights.',
    line: 'Teo worked the late ferries for nine years and drank bad coffee on every crossing. Umbrista is the apology.',
  },
  {
    name: 'Lia Brandão',
    role: 'Roasts the beans.',
    line: 'Lia roasts the Harbour blend on Tuesday mornings and tastes every batch twice, hot and then cold, because the last sip counts too.',
  },
  {
    name: 'Amaro Lins',
    role: 'Bakes the night snacks.',
    line: 'Amaro bakes after midnight, when the oven is free and the street is quiet. The custard tarts are burnt on purpose.',
  },
]

/** One part of the story, named by its heading. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="story-part">
      <h2 id={headingId} className="story-heading">
        {title}
      </h2>
      {children}
    </section>
  )
}

/** A photograph across the whole width, its top and bottom edges fading into the night: never boxed. */
function Band({ children }: { children: ReactNode }) {
  return <div className="story-band">{children}</div>
}

/** Why a café opens at dusk, the people behind the counter (invented), and the craft. */
export default function Story() {
  return (
    <div className="story">
      <div className="page story-intro">
        <PageHeading art={<StoryArt />}>Story</PageHeading>
        <p className="page-lede">A coffee bar that opens when the light goes, in a city that stays up.</p>
      </div>

      <Part title="Why dusk">
        <p>
          Calvessa is a port. The fog comes in every evening and the trams run all night. For a lot of the city, the
          day starts at dusk: ferry crews, nurses on the night shift, bakers, students, and the people who simply
          think better in the dark.
        </p>
        <p>
          The cafés were closing just as they woke up. So we open at sunset and close at three. The hour moves with the
          year, and so do we.
        </p>
      </Part>

      <Band>
        <Picture
          name="street-dusk"
          alt="A fogged hill street in Calvessa at dusk, tram rails running down it and one café window lit."
          className="story-photo"
        />
      </Band>

      <Part title="The people">
        <ul className="story-people">
          {PEOPLE.map((person) => (
            <li key={person.name} className="story-person">
              <h3 className="story-name">{person.name}</h3>
              <p className="story-role">{person.role}</p>
              <p>{person.line}</p>
            </li>
          ))}
        </ul>
        <p className="story-note">Teo, Lia and Amaro are invented, like the café. The care they take is the point.</p>
      </Part>

      <Band>
        <Picture name="crema-macro" alt="Crema on a fresh espresso, close up, with steam rising from it." className="story-photo" />
      </Band>

      <Part title="The craft">
        <p>
          The house espresso is a double, pulled slowly, in about twenty-eight seconds. A ristretto stops short of it,
          a lungo runs long through the same coffee. The milk is steamed to drinking heat and no further, so it stays
          sweet. The water comes soft from the hill.
        </p>
        <p>
          We weigh everything. We taste the first cup of every night, and pour it away if it is not right. Nobody sees
          that cup. It is still the most important one.
        </p>
        <p>
          The menu is short on purpose: nine drinks and three night snacks, few enough to make well at three in the
          morning.
        </p>
      </Part>

      <nav aria-label="Where next" className="story-next">
        <Link to="/menu" className={buttonClasses('primary')}>
          The menu
        </Link>
        <Link to="/visit" className={buttonClasses('secondary')}>
          Find us
        </Link>
      </nav>
    </div>
  )
}
