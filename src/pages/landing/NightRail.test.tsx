import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAPTERS } from '../../scene/journey/chapters'
import { NIGHT_HOURS, NightRail } from './NightRail'

/** Lay the five chapters out one screen (800px) apart, with the page scrolled to `scrollY`. */
function layChapters(scrollY: number) {
  for (const [index, chapter] of CHAPTERS.entries()) {
    const section = document.querySelector<HTMLElement>(`[data-chapter="${chapter.id}"]`)!
    section.getBoundingClientRect = () => ({ top: index * 800 - scrollY, height: 800 }) as DOMRect
  }
  Object.defineProperty(window, 'scrollY', { configurable: true, value: scrollY })
}

function Page() {
  return (
    <>
      <NightRail />
      {CHAPTERS.map((chapter) => (
        <section key={chapter.id} data-chapter={chapter.id} />
      ))}
    </>
  )
}

describe('NightRail', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('has an hour for every chapter, through the night in order', () => {
    expect(Object.keys(NIGHT_HOURS)).toEqual(CHAPTERS.map((chapter) => chapter.id))
    expect(Object.values(NIGHT_HOURS)).toEqual(['18:40', '20:10', '21:30', '23:50', '01:50'])
  })

  it('names each stop by its chapter and its hour', () => {
    render(<Page />)
    const rail = screen.getByRole('navigation', { name: 'The night, hour by hour' })
    const stops = rail.querySelectorAll('button')
    expect(stops).toHaveLength(CHAPTERS.length)
    expect(stops[2]).toHaveTextContent(`${CHAPTERS[2]!.title}${NIGHT_HOURS.dusk}`)
  })

  it('lights the chapter at the middle of the screen as the page scrolls', async () => {
    render(<Page />)
    layChapters(0)
    await act(async () => {
      window.dispatchEvent(new Event('scroll'))
      await new Promise((resolve) => requestAnimationFrame(resolve))
    })
    expect(screen.getByRole('button', { current: 'step' })).toHaveTextContent('The craft')

    layChapters(1700)
    await act(async () => {
      window.dispatchEvent(new Event('scroll'))
      await new Promise((resolve) => requestAnimationFrame(resolve))
    })
    expect(screen.getByRole('button', { current: 'step' })).toHaveTextContent('The pour')
  })

  it('takes the visitor to a chapter, centred, when its hour is chosen', async () => {
    render(<Page />)
    layChapters(0)
    await userEvent.click(screen.getByRole('button', { name: /The rosetta/ }))
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 2400 }))

    await userEvent.click(screen.getByRole('button', { name: /The craft/ }))
    expect(window.scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ top: 0 }))
  })
})
