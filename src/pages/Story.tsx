import { useId, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { LateScatter } from '../app/late'
import type { StillName } from '../media/manifest'
import { Picture } from '../media/Picture'
import type { Bean } from '../ui/scene/Scatter'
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

type Vars = CSSProperties & Record<`--${string}`, string | number>

/**
 * The craft in four numbers, each counted up as it arrives (Story.css). The number is drawn for the
 * eye; what is read out is the sentence beside it.
 */
const FACTS: readonly {
  to: number
  unit?: string
  spoken: string
  label: string
}[] = [
  {
    to: 28,
    unit: 's',
    spoken: 'About 28 seconds',
    label: 'to pull the house double',
  },
  { to: 9, spoken: 'Nine', label: 'drinks on the menu' },
  { to: 3, spoken: 'Three', label: 'night snacks beside them' },
  { to: 3, unit: ':00', spoken: 'At 03:00', label: 'the lamps go out' },
]

/** Beans down the length of the story, clear of the reading column's middle. */
const BEANS: readonly Bean[] = [
  [86, 3, 1.4, 200, 2.6],
  [70, 9, 0.6, -120, 1.4],
  [92, 24, 1.1, -160, 2.2],
  [4, 31, 1.6, 240, 2.8],
  [80, 47, 0.7, 110, 1.5],
  [6, 58, 1.2, -200, 2.3],
  [88, 70, 1.5, 180, 2.7],
  [10, 84, 0.8, -90, 1.6],
]

/**
 * One part of the story, played as a scene: a photograph fills the screen and stays there, pinned,
 * while the part's words scroll up over it; then the next scene takes over. The photograph's top
 * and bottom fade into the night, so it is never a box, and a word in the lamp's orange slides
 * across it, for the eye. With motion allowed the photograph pushes in slowly as the scene plays
 * and the words rise into place (Story.css); with reduced motion it simply stays still behind them.
 */
function Scene({
  title,
  word,
  photo,
  children,
}: {
  title: string
  word: string
  photo: ReactNode
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="story-scene">
      <div className="story-set">
        {photo}
        <span className="story-set-word" aria-hidden="true">
          {word}
        </span>
      </div>
      <div className="story-part">
        <h2 id={headingId} className="story-heading">
          {title}
        </h2>
        {children}
      </div>
    </section>
  )
}

/**
 * A small photograph set into the opening sentence between its words (the owner's word, 2026-12-20),
 * an oval of the night with soft edges. The words around it say everything, so it is for the eye:
 * hidden from screen readers, though still described. With motion allowed the photographs open
 * into place one after another as the page arrives (Story.css).
 */
function InlinePhoto({ name, alt, order }: { name: StillName; alt: string; order: number }) {
  return (
    <span className="story-inline-photo" style={{ '--order': order } as Vars} aria-hidden="true">
      <Picture name={name} alt={alt} sizes="7rem" className="story-inline-still" />
    </span>
  )
}

/** Why a café opens at dusk, the people behind the counter (invented), and the craft. */
export default function Story() {
  return (
    <div className="story">
      <LateScatter beans={BEANS} />
      <div className="page story-intro">
        <PageHeading art={<StoryArt />}>Story</PageHeading>
        <p className="page-lede story-opening">
          A coffee bar that opens when <InlinePhoto name="street-dusk" alt="The hill street at dusk." order={0} /> the
          light goes, pulls every cup at <InlinePhoto name="crema-macro" alt="Crema on an espresso." order={1} />{' '}
          ninety-three degrees, and keeps a seat by{' '}
          <InlinePhoto name="rain-window" alt="Rain on the café's window." order={2} /> the window until three.
        </p>
      </div>

      <Scene
        title="Why dusk"
        word="Dusk"
        photo={
          <Picture
            name="street-dusk"
            alt="A fogged hill street in Calvessa at dusk, tram rails running down it and one café window lit."
            className="story-photo"
          />
        }
      >
        <p>
          Calvessa is a port. The fog comes in every evening and the trams run all night. For a lot of the city, the day
          starts at dusk: ferry crews, nurses on the night shift, bakers, students, and the people who simply think
          better in the dark.
        </p>
        <p>
          The cafés were closing just as they woke up. So we open at sunset and close at three. The hour moves with the
          year, and so do we.
        </p>
      </Scene>

      <Scene
        title="The people"
        word="Rain"
        photo={
          <Picture
            name="rain-window"
            alt="A cup on the café's window ledge at night under the lamp, rain on the glass and the tram rails shining in the street outside."
            className="story-photo"
          />
        }
      >
        <ul className="story-people">
          {PEOPLE.map((person) => (
            <li key={person.name} className="story-person" data-initial={person.name[0]}>
              <h3 className="story-name">{person.name}</h3>
              <p className="story-role">{person.role}</p>
              <p>{person.line}</p>
            </li>
          ))}
        </ul>
        <p className="story-note">Teo, Lia and Amaro are invented, like the café. The care they take is the point.</p>
      </Scene>

      <Scene
        title="The craft"
        word="Crema"
        photo={
          <Picture
            name="crema-macro"
            alt="Crema on a fresh espresso, close up, with steam rising from it."
            className="story-photo"
          />
        }
      >
        <p>
          The house espresso is a double, pulled slowly, in about twenty-eight seconds. A ristretto stops short of it, a
          lungo runs long through the same coffee. The milk is steamed to drinking heat and no further, so it stays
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
        <ul className="story-facts">
          {FACTS.map((fact) => (
            <li key={fact.label} className="story-fact" style={{ '--to': fact.to } as Vars}>
              <span className="story-fact-number" data-unit={fact.unit ?? ''} aria-hidden="true" />
              <span className="story-fact-label">
                <span className="visually-hidden">{fact.spoken} </span>
                {fact.label}
              </span>
            </li>
          ))}
        </ul>
      </Scene>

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
