import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { SoundToggle } from './SoundToggle'

function renderToggle() {
  return render(
    <MemoryRouter>
      <SoundToggle />
    </MemoryRouter>,
  )
}

describe('SoundToggle', () => {
  afterEach(() => window.localStorage.clear())

  it('is off until pressed, named for what it is', () => {
    renderToggle()
    expect(screen.getByRole('button', { name: 'Night sounds' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('turns on and off when pressed, and remembers the choice', () => {
    renderToggle()
    const button = screen.getByRole('button', { name: 'Night sounds' })
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(window.localStorage.getItem('umbrista-sound')).toBe('on')
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(window.localStorage.getItem('umbrista-sound')).toBeNull()
  })

  it('stays on from the last visit', () => {
    window.localStorage.setItem('umbrista-sound', 'on')
    renderToggle()
    expect(screen.getByRole('button', { name: 'Night sounds' })).toHaveAttribute('aria-pressed', 'true')
  })
})
