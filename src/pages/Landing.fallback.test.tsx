import { act, render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetSceneGate } from '../scene/gate'
import { journeyProgress } from '../scene/journey/progress'
import { frameUrl } from '../sequence/plan'
import { useFakeIntersectionObserver } from '../test/intersection'
import { Landing } from './Landing'

// The choreography's chunk fails to load (a dropped connection, a stale deploy).
vi.mock('./landing/journeyScroll', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

const SLOW = { timeout: 5000 }

useFakeIntersectionObserver()

afterEach(() => {
  journeyProgress.set(0)
  resetSceneGate()
})

describe('Landing, when the scroll choreography cannot load', () => {
  it('shows its chapters as stills, as reduced motion does: no stage, no canvas, each chapter’s own frame', async () => {
    const { container } = render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )
    act(() => {
      window.dispatchEvent(new Event('pointermove'))
    })
    await waitFor(() => expect(container.querySelector('.journey')).toHaveAttribute('data-motion', 'still'), SLOW)
    expect(container.querySelector('.cup-stage')).toBeNull()
    expect(container.querySelector('canvas')).toBeNull()
    const stills = [...container.querySelectorAll('section[data-chapter] img[src^="/sequences/hero/"]')].map((image) => [
      image.closest<HTMLElement>('section')!.dataset.chapter,
      image.getAttribute('src'),
    ])
    expect(stills).toEqual([
      ['cup', frameUrl('hero', 'd', 15)],
      ['dusk', frameUrl('hero', 'd', 45)],
      ['window', frameUrl('hero', 'd', 75)],
      ['last-cup', frameUrl('hero', 'd', 105)],
    ])
  }, 15_000)
})
