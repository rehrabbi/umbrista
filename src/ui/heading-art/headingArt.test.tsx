import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PageHeading } from '../PageHeading'
import { BrewArt } from './BrewArt'
import { JournalArt } from './JournalArt'
import { MenuArt } from './MenuArt'
import { ReserveArt } from './ReserveArt'
import { StoryArt } from './StoryArt'
import { VisitArt } from './VisitArt'

const ARTS: [string, ReactNode][] = [
  ['Menu', <MenuArt key="menu" coffees={9} snacks={3} />],
  ['Brew your own', <BrewArt key="brew" />],
  ['Story', <StoryArt key="story" />],
  ['Visit', <VisitArt key="visit" />],
  ['Journal', <JournalArt key="journal" />],
  ['Reserve a table', <ReserveArt key="reserve" />],
]

function heading(title: string, art: ReactNode) {
  return render(
    <MemoryRouter>
      <PageHeading art={art}>{title}</PageHeading>
    </MemoryRouter>,
  )
}

describe('PageHeading with drawn art', () => {
  it.each(ARTS)('reads %s as its title and hides the drawing', (title, art) => {
    const { container } = heading(title, art)
    const h1 = screen.getByRole('heading', { level: 1, name: title })
    expect(h1.querySelector('.visually-hidden')).toHaveTextContent(title)
    expect(container.querySelector('.heading-art')).toHaveAttribute('aria-hidden', 'true')
    // The drawing replaces the letter-by-letter rise.
    expect(container.querySelector('[data-kinetic]')).toBeNull()
  })

  it('still rises letter by letter without art', () => {
    const { container } = render(
      <MemoryRouter>
        <PageHeading>Join the list</PageHeading>
      </MemoryRouter>,
    )
    expect(container.querySelector('[data-kinetic]')).toHaveAttribute('data-state', 'rising')
  })
})

describe('the drawings', () => {
  it('counts the night on the menu board', () => {
    const { container } = render(<MenuArt coffees={9} snacks={3} />)
    expect(container.querySelector('.board-word')).toHaveTextContent('Menu')
    expect(container.querySelector('.board-small')).toHaveTextContent('9 coffees · 3 small things')
    // Every letter on a board sits a little crooked, the same way each time.
    const tilts = [...container.querySelectorAll<HTMLElement>('.board-word .art-l')].map((l) =>
      l.style.getPropertyValue('--tilt'),
    )
    expect(tilts).toEqual(['-1.8deg', '0.45deg', '-1.35deg', '0.9deg'])
  })

  it('hangs the lamp over the S, halfway up the hill, and warms the letters nearest it most', () => {
    const { container } = render(<VisitArt />)
    const letters = [...container.querySelectorAll<HTMLElement>('.art-l')]
    expect(letters.map((l) => l.textContent)).toEqual(['V', 'i', 's', 'i', 't'])
    expect(letters[2]!.querySelector('.hill-lamp')).not.toBeNull()
    expect(container.querySelectorAll('.hill-lamp')).toHaveLength(1)
    expect(letters.map((l) => l.style.getPropertyValue('--warm'))).toEqual(['0.24', '0.62', '1', '0.62', '0.24'])
  })

  it('writes JOURNAL in ink, one letter after another', () => {
    const { container } = render(<JournalArt />)
    const letters = [...container.querySelectorAll<SVGTSpanElement>('.journal-ink tspan')]
    expect(letters.map((l) => l.textContent).join('')).toBe('JOURNAL')
    expect(letters.map((l) => l.style.getPropertyValue('--i'))).toEqual(['0', '1', '2', '3', '4', '5', '6'])
  })

  it('lights the story skyline in three layers over the same word', () => {
    const { container } = render(<StoryArt />)
    expect([...container.querySelectorAll('.city-lit')].map((l) => l.textContent)).toEqual(['Story', 'Story', 'Story'])
    expect(container.querySelector('.city-base')).toHaveTextContent('Story')
  })
})
