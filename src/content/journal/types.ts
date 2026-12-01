import type { JSX } from 'react'

/** One journal entry. The words live in the repository, as code; there is no CMS (spec, non-goals). */
export interface JournalPost {
  /** Stable and URL-safe: the post's address is /journal/<slug>. */
  slug: string
  title: string
  /** ISO date, YYYY-MM-DD. */
  date: string
  /** One or two sentences for the list. */
  summary: string
  Body: () => JSX.Element
}
