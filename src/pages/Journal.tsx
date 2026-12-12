import { useId, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { LateScatter } from '../app/late'
import { POSTS, postDate } from '../content/journal'
import { JournalArt } from '../ui/heading-art/JournalArt'
import { PageHeading } from '../ui/PageHeading'
import { GhostWord } from '../ui/scene/GhostWord'
import type { Bean } from '../ui/scene/Scatter'
import './Journal.css'

/** Beans down the right of the list, where the entries leave the night empty. */
const BEANS: readonly Bean[] = [
  [74, 8, 1.4, 200, 2.6],
  [88, 26, 0.7, -120, 1.5],
  [66, 44, 1.2, 160, 2.3],
  [84, 66, 1.5, -220, 2.8],
  [72, 86, 0.8, 100, 1.6],
]

/** The journal: every post, newest first, with its date and a line about it. */
export default function Journal() {
  const listId = useId()
  return (
    <div className="page journal">
      <GhostWord word="After hours" place="edge" />
      <LateScatter beans={BEANS} />
      <PageHeading art={<JournalArt />}>Journal</PageHeading>
      <p className="page-lede">Notes from behind the counter, written after closing.</p>
      <h2 id={listId} className="visually-hidden">
        Journal entries
      </h2>
      <ol className="journal-list" aria-labelledby={listId} style={{ '--entries': POSTS.length } as CSSProperties}>
        {POSTS.map((post) => (
          <li key={post.slug} className="journal-entry">
            <article>
              <time dateTime={post.date} className="journal-date">
                {postDate(post.date)}
              </time>
              <h3 className="journal-title">
                <Link to={`/journal/${post.slug}`}>{post.title}</Link>
              </h3>
              <p className="journal-summary">{post.summary}</p>
            </article>
          </li>
        ))}
      </ol>
    </div>
  )
}
