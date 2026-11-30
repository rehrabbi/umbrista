import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { POSTS, findPost, postDate } from '../content/journal'
import Journal from './Journal'

describe('the journal posts', () => {
  it('are three to five, newest first, each with a unique URL-safe slug and an ISO date in November 2026', () => {
    expect(POSTS.length).toBeGreaterThanOrEqual(3)
    expect(POSTS.length).toBeLessThanOrEqual(5)
    const dates = POSTS.map((post) => post.date)
    expect(dates).toEqual(dates.toSorted().toReversed())
    expect(new Set(POSTS.map((post) => post.slug)).size).toBe(POSTS.length)
    for (const post of POSTS) {
      expect(post.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(post.date).toMatch(/^2026-11-\d{2}$/)
      expect(post.title.trim()).not.toBe('')
      expect(post.summary.trim()).not.toBe('')
    }
  })

  it('are found by slug, and nothing else is', () => {
    const first = POSTS[0]!
    expect(findPost(first.slug)).toBe(first)
    expect(findPost('no-such-post')).toBeUndefined()
    expect(findPost(undefined)).toBeUndefined()
  })

  it('show their dates the way people write them', () => {
    expect(postDate('2026-11-07')).toBe('7 November 2026')
    expect(postDate('2026-11-28')).toBe('28 November 2026')
  })

  it('use no exclamation marks, as the voice asks', () => {
    for (const post of POSTS) {
      const { container, unmount } = render(
        <MemoryRouter>
          <post.Body />
        </MemoryRouter>,
      )
      expect(`${post.title} ${post.summary} ${container.textContent}`).not.toContain('!')
      unmount()
    }
  })
})

describe('Journal', () => {
  it('lists every post, newest first, with its date and a link to it', () => {
    render(
      <MemoryRouter>
        <Journal />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Journal' })).toBeInTheDocument()
    const items = within(screen.getByRole('list', { name: 'Journal entries' })).getAllByRole('listitem')
    expect(items).toHaveLength(POSTS.length)
    POSTS.forEach((post, index) => {
      const item = items[index]!
      expect(within(item).getByRole('link', { name: post.title })).toHaveAttribute('href', `/journal/${post.slug}`)
      const time = item.querySelector('time')
      expect(time).toHaveAttribute('datetime', post.date)
      expect(time).toHaveTextContent(postDate(post.date))
      expect(item).toHaveTextContent(post.summary)
    })
  })
})
