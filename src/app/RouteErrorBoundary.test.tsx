import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RouteErrorBoundary } from './RouteErrorBoundary'

function Boom(): never {
  throw new Error('Failed to fetch dynamically imported module')
}

function at(resetKey: string, page: React.ReactNode) {
  return (
    <MemoryRouter>
      <RouteErrorBoundary resetKey={resetKey}>{page}</RouteErrorBoundary>
    </MemoryRouter>
  )
}

describe('RouteErrorBoundary', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the page area failure with a reload button instead of a blank site', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const reload = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, reload })
    render(at('/menu', <Boom />))
    expect(screen.getByRole('heading', { level: 1, name: 'This page did not load.' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reload the page' }))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('forgets the failure when the visitor goes to another page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(at('/menu', <Boom />))
    rerender(at('/visit', <p>Visit</p>))
    expect(screen.queryByText('This page did not load.')).not.toBeInTheDocument()
    expect(screen.getByText('Visit')).toBeInTheDocument()
  })
})
