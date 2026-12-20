import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

// A lazy page is compiled on its first import; on a busy test run that can take several seconds,
// so the find waits long and the test outlasts it.
const LAZY = { timeout: 8000 }

const ROUTES: ReadonlyArray<readonly [path: string, h1: string, title: string]> = [
  ['/', 'Umbrista We open when the light goes.', 'Umbrista · A coffee bar that opens at dusk'],
  ['/menu', 'Menu', 'Menu · Umbrista'],
  ['/brew', 'Brew your own', 'Brew your own · Umbrista'],
  ['/story', 'Story', 'Story · Umbrista'],
  ['/visit', 'Visit', 'Visit · Umbrista'],
  ['/journal', 'Journal', 'Journal · Umbrista'],
  ['/journal/first-night', 'Before the first night', 'Before the first night · Journal · Umbrista'],
  ['/reserve', 'Reserve a table', 'Reserve a table · Umbrista'],
  ['/order', 'Order ahead', 'Order ahead · Umbrista'],
  ['/join', 'Join the list', 'Join the list · Umbrista'],
  ['/privacy', 'Privacy', 'Privacy · Umbrista'],
  ['/staff', 'Staff', 'Staff · Umbrista'],
]

describe('routes', () => {
  it.each(ROUTES)(
    '%s has exactly one h1, the honesty note and the right title',
    async (path, h1, title) => {
      renderAt(path)
      expect(await screen.findByRole('heading', { level: 1, name: h1 }, LAZY)).toBeInTheDocument()
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
      // The footer, which carries the note, arrives once the page has loaded (App.tsx).
      expect(await screen.findByText('Umbrista is a design project, not a real café.', {}, LAZY)).toBeInTheDocument()
      await waitFor(() => expect(document.title).toBe(title))
    },
    15_000,
  )

  it('shows the not-found page, with a link home, for an unknown path', async () => {
    renderAt('/nowhere/at/all')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nothing down here but the dark.' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Wrong turn after midnight. It happens. One lamp is still on, and the bar is back this way.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the bar' })).toHaveAttribute('href', '/')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(await screen.findByText('Umbrista is a design project, not a real café.', {}, LAZY)).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Not found · Umbrista'))
  })

  it('has a main landmark that is the skip link target', async () => {
    renderAt('/')
    await screen.findByRole('heading', { level: 1 })
    const main = screen.getByRole('main')
    expect(main).toHaveAttribute('id', 'main')
    expect(main).toHaveAttribute('tabindex', '-1')
  })
})

describe('landing page', () => {
  it('renders its heading synchronously, as part of the first bundle', async () => {
    // A fresh module registry, so no earlier test has already resolved a lazy import.
    vi.resetModules()
    const { App: FreshApp } = await import('./App')
    render(
      <MemoryRouter initialEntries={['/']}>
        <FreshApp />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Umbrista We open when the light goes.' })).toBeInTheDocument()
  })
})

describe('route focus', () => {
  it('does not move focus on the first render', async () => {
    renderAt('/menu')
    await screen.findByRole('heading', { level: 1, name: 'Menu' })
    expect(document.body).toHaveFocus()
  })

  it('moves focus to the new page heading after following a nav link', async () => {
    renderAt('/')
    await screen.findByRole('heading', { level: 1, name: 'Umbrista We open when the light goes.' })
    expect(document.body).toHaveFocus()

    await userEvent.click(screen.getByRole('link', { name: 'Story' }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Story' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(document.title).toBe('Story · Umbrista')
  })

  it('also moves focus from a lazy page back to the landing page', async () => {
    renderAt('/story')
    await screen.findByRole('heading', { level: 1, name: 'Story' })
    await userEvent.click(screen.getByRole('link', { name: 'Umbrista, home' }))
    const heading = await screen.findByRole('heading', { level: 1, name: 'Umbrista We open when the light goes.' })
    await waitFor(() => expect(heading).toHaveFocus())
  })
})

/** Lets a test navigate in the app the way a link would, to an address no link points at. */
let go: NavigateFunction | undefined
function Navigator() {
  const navigate = useNavigate()
  useEffect(() => {
    go = navigate
  }, [navigate])
  return null
}

function renderWithNavigator(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Navigator />
      <App />
    </MemoryRouter>,
  )
}

describe('route-owned titles', () => {
  it('names a journal address that is no post "Not found", on a direct load', async () => {
    renderAt('/journal/no-such-night')
    await screen.findByRole('heading', { level: 1, name: 'Nothing down here but the dark.' }, LAZY)
    await waitFor(() => expect(document.title).toBe('Not found · Umbrista'))
  })

  it('follows in-app navigation: a post, an unknown slug, and back to the journal', async () => {
    renderWithNavigator('/journal')
    await screen.findByRole('heading', { level: 1, name: 'Journal' }, LAZY)
    await waitFor(() => expect(document.title).toBe('Journal · Umbrista'))

    await userEvent.click(screen.getByRole('link', { name: 'Before the first night' }))
    await screen.findByRole('heading', { level: 1, name: 'Before the first night' }, LAZY)
    await waitFor(() => expect(document.title).toBe('Before the first night · Journal · Umbrista'))

    await act(async () => go?.('/journal/no-such-night'))
    await screen.findByRole('heading', { level: 1, name: 'Nothing down here but the dark.' }, LAZY)
    await waitFor(() => expect(document.title).toBe('Not found · Umbrista'))

    await act(async () => go?.('/journal'))
    await screen.findByRole('heading', { level: 1, name: 'Journal' }, LAZY)
    await waitFor(() => expect(document.title).toBe('Journal · Umbrista'))
  }, 15_000)
})

describe('pageFor', () => {
  it('names the chunk each route opens, and none for the landing page', async () => {
    const { pageFor } = await import('./routes')
    expect(pageFor('/')).toBeUndefined()
    expect(pageFor('/menu')).toBe('menu')
    expect(pageFor('/menu/')).toBe('menu')
    expect(pageFor('/journal')).toBe('journal')
    expect(pageFor('/journal/first-night')).toBe('journalPost')
    expect(pageFor('/journal/a/b')).toBe('notFound')
    expect(pageFor('/staff')).toBe('staff')
    expect(pageFor('/nowhere/at/all')).toBe('notFound')
    expect(pageFor('/nowhere')).toBe('notFound')
  })
})
