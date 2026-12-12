import { useId } from 'react'
import { Link } from 'react-router'
import { POSTS, postDate } from '../content/journal'
import { JournalArt } from '../ui/heading-art/JournalArt'
import { PageHeading } from '../ui/PageHeading'
import './Journal.css'

/** The journal: every post, newest first, with its date and a line about it. */
export default function Journal() {
  const listId = useId()
  return (
    <div className="page journal">
      <PageHeading art={<JournalArt />}>Journal</PageHeading>
      <p className="page-lede">Notes from behind the counter, written after closing.</p>
      <h2 id={listId} className="visually-hidden">
        Journal entries
      </h2>
      <ol className="journal-list" aria-labelledby={listId}>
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
