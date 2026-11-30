import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { POSTS, postDate } from '../content/journal'
import JournalPost from './JournalPost'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/journal/:slug" element={<JournalPost />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('JournalPost', () => {
  it.each(POSTS.map((post) => [post.slug, post] as const))('shows %s: its title, its date and its words', (_slug, post) => {
    const { container } = renderAt(`/journal/${post.slug}`)
    expect(screen.getByRole('heading', { level: 1, name: post.title })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const time = container.querySelector('article time')
    expect(time).toHaveAttribute('datetime', post.date)
    expect(time).toHaveTextContent(postDate(post.date))
    expect(container.querySelectorAll('article p').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('link', { name: 'All journal entries' })).toHaveAttribute('href', '/journal')
  })

  it('shows the not-found page for a slug that is not a post', () => {
    renderAt('/journal/no-such-night')
    expect(screen.getByRole('heading', { level: 1, name: 'Nothing down here but the dark.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the bar' })).toHaveAttribute('href', '/')
  })
})
