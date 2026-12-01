import { firstNight } from './first-night'
import { harbourBlend } from './harbour-blend'
import { theLamp } from './the-lamp'
import { theLastTram } from './the-last-tram'
import type { JournalPost } from './types'

export type { JournalPost } from './types'

/** Every journal post, newest first. */
export const POSTS: JournalPost[] = [firstNight, theLamp, theLastTram, harbourBlend].toSorted((a, b) =>
  b.date.localeCompare(a.date),
)

/** The post at a slug, if there is one. */
export function findPost(slug: string | undefined): JournalPost | undefined {
  return POSTS.find((post) => post.slug === slug)
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** A post's ISO date the way people write it: "7 November 2026". The date is a calendar day, not an instant. */
export function postDate(iso: string): string {
  return DATE.format(new Date(`${iso}T00:00:00Z`))
}
