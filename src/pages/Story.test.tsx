import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import Story from './Story'

function renderStory() {
  return render(
    <MemoryRouter>
      <Story />
    </MemoryRouter>,
  )
}

describe('Story', () => {
  it('tells why a café opens at dusk, the people and the craft', () => {
    renderStory()
    expect(screen.getByRole('heading', { level: 1, name: 'Story' })).toBeInTheDocument()
    for (const name of ['Why dusk', 'The people', 'The craft']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    }
  })

  it('opens with a sentence that has three small photographs set into it, for the eye', () => {
    const { container } = renderStory()
    const opening = container.querySelector('.story-opening')!
    expect(opening).toHaveTextContent(
      'A coffee bar that opens when the light goes, pulls every cup at ninety-three degrees, and keeps a seat by the window until three.',
    )
    const photos = opening.querySelectorAll('.story-inline-photo')
    expect(photos).toHaveLength(3)
    for (const photo of photos) expect(photo).toHaveAttribute('aria-hidden', 'true')
  })

  it('says the people are invented, like the café', () => {
    renderStory()
    expect(screen.getByText(/are invented, like the café/)).toBeInTheDocument()
  })

  it('uses the approved stills, described, and never in a box', () => {
    const { container } = renderStory()
    const images = [...container.querySelectorAll('img')]
    expect(images.length).toBeGreaterThan(0)
    for (const image of images) {
      expect(image.getAttribute('alt')?.trim()).not.toBe('')
      expect(image).toHaveAttribute('loading', 'lazy')
    }
    const css = readFileSync('src/pages/Story.css', 'utf8')
    expect(css).not.toMatch(/border(-radius)?\s*:/)
    expect(css).not.toMatch(/box-shadow\s*:/)
    expect(css).toMatch(/mask-image:/)
  })

  it('is true to the menu and Brew about the pulls: not every shot is a double espresso', () => {
    renderStory()
    const craft = screen.getByRole('heading', { level: 2, name: 'The craft' }).parentElement!
    expect(craft).not.toHaveTextContent('Every espresso is a double')
    expect(craft).toHaveTextContent('The house espresso is a double')
    expect(craft).toHaveTextContent('ristretto')
    expect(craft).toHaveTextContent('lungo')
  })

  it('has no exclamation marks', () => {
    const { container } = renderStory()
    expect(container.textContent).not.toContain('!')
  })
})
