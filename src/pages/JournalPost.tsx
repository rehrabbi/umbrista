import { Link, useParams } from 'react-router'
import { useRouteTitle } from '../app/routeTitle'
import { findPost, postDate } from '../content/journal'
import { PageHeading } from '../ui/PageHeading'
import NotFound, { NOT_FOUND_TITLE } from './NotFound'
import './Journal.css'

/** One journal post, by the slug in its address. A slug that is no post is the not-found page. */
export default function JournalPost() {
  const { slug } = useParams()
  const post = findPost(slug)
  useRouteTitle(post ? `${post.title} · Journal · Umbrista` : NOT_FOUND_TITLE)
  if (!post) return <NotFound />
  const { Body } = post
  return (
    <article className="page journal-post">
      <time dateTime={post.date} className="journal-date">
        {postDate(post.date)}
      </time>
      <PageHeading className="journal-post-title">{post.title}</PageHeading>
      <div className="journal-body">
        <Body />
      </div>
      <p>
        <Link to="/journal" className="journal-back">
          All journal entries
        </Link>
      </p>
    </article>
  )
}
