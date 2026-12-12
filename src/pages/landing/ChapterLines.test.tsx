import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CHAPTERS } from '../../scene/journey/chapters'
import { ChapterLine, HeroLine } from './ChapterLines'

/** What a drawing spells, read the way the eye reads it: one space between words, any case. */
const spelled = (art: Element | null) => (art?.textContent ?? '').replace(/\s+/g, ' ').trim().toLowerCase()

describe('the chapters’ drawn lines', () => {
  for (const chapter of CHAPTERS) {
    it(`keep “${chapter.line}” whole as text and spell it in the drawing`, () => {
      const { container } = render(chapter.id === 'craft' ? <HeroLine motion /> : <ChapterLine id={chapter.id} />)
      expect(container.querySelector('.visually-hidden')).toHaveTextContent(chapter.line)
      const art = container.querySelector('.line-art')
      expect(art).toHaveAttribute('aria-hidden', 'true')
      expect(spelled(art)).toBe(chapter.line.toLowerCase())
    })
  }

  it('numbers each letter from its word’s centre for the bloom', () => {
    const { container } = render(<ChapterLine id="dusk" />)
    const letters = [...container.querySelectorAll<HTMLElement>('.pour-blooms .art-letter')]
    expect(letters.map((letter) => letter.textContent).join('')).toBe('blooms')
    expect(letters.map((letter) => letter.style.getPropertyValue('--o'))).toEqual(['2.5', '1.5', '0.5', '-0.5', '-1.5', '-2.5'])
    expect(letters[0]!.style.getPropertyValue('--d')).toBe('1')
  })

  it('sways the rosetta’s leaves in from alternate sides, one row at a time', () => {
    const { container } = render(<ChapterLine id="window" />)
    const leaves = [...container.querySelectorAll<HTMLElement>('.rosetta-leaf')]
    expect(leaves).toHaveLength(6)
    expect(leaves.map((leaf) => leaf.style.getPropertyValue('--side'))).toEqual(['-1', '1', '-1', '1', '-1', '1'])
  })

  it('leaves the opening still when motion is not allowed', () => {
    const { container } = render(<HeroLine motion={false} />)
    expect(container.querySelector('[data-line="craft"]')).not.toHaveAttribute('data-state')
  })
})
