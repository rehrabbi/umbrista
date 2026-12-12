import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GhostWord } from './GhostWord'
import Scatter, { type Bean } from './Scatter'

const BEANS: readonly Bean[] = [
  [10, 20, 1.4, 90, 2],
  [80, 60, 0.6, -45, 1.5],
]

describe('Scatter', () => {
  it('draws one bean for each, hidden from assistive technology', () => {
    const { container } = render(<Scatter beans={BEANS} />)
    const scene = container.querySelector('.scatter')
    expect(scene).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelectorAll('svg.scatter-bean')).toHaveLength(2)
  })

  it('places each bean where it is told, and softens the far ones', () => {
    const { container } = render(<Scatter beans={BEANS} />)
    const [near, far] = container.querySelectorAll<SVGElement>('svg.scatter-bean')
    expect(near!.style.getPropertyValue('--x')).toBe('10%')
    expect(near!.style.getPropertyValue('--size')).toBe('2rem')
    expect(near).not.toHaveClass('is-far')
    expect(far).toHaveClass('is-far')
  })
})

describe('GhostWord', () => {
  it('is for the eye only, and stands where it is placed', () => {
    const { container } = render(<GhostWord word="Tonight" place="edge" />)
    const word = container.querySelector('.ghost-word')
    expect(word).toHaveAttribute('aria-hidden', 'true')
    expect(word).toHaveClass('ghost-edge')
    expect(word).toHaveTextContent('Tonight')
  })
})
