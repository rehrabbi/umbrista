import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { Footer } from './Footer'
import { Nav } from './Nav'
import { SkipLink } from './SkipLink'

function renderNav(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Nav />
      <Routes>
        <Route path="*" element={<p>page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

/** Puts the window at `y` and tells the page it scrolled. */
function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
    fireEvent.scroll(window)
  })
}

function BackButton() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Go back
    </button>
  )
}

describe('Nav', () => {
  it('has the logo as the home link and the page links and call to action', () => {
    renderNav()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('link', { name: 'Umbrista, home' })).toHaveAttribute('href', '/')
    for (const [name, href] of [
      ['Menu', '/menu'],
      ['Brew', '/brew'],
      ['Story', '/story'],
      ['Visit', '/visit'],
      ['Journal', '/journal'],
      ['Reserve a table', '/reserve'],
    ]) {
      expect(within(nav).getByRole('link', { name })).toHaveAttribute('href', href)
    }
  })

  it('marks the current page', () => {
    renderNav('/visit')
    expect(screen.getByRole('link', { name: 'Visit' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Menu' })).not.toHaveAttribute('aria-current')
  })

  it('keeps the section marked on a page inside it', () => {
    renderNav('/journal/first-night')
    expect(screen.getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page')
  })

  it('has a menu button that discloses the links, with the state and the target exposed', async () => {
    renderNav()
    const button = screen.getByRole('button', { name: 'Menu' })
    const list = document.getElementById(button.getAttribute('aria-controls') ?? '')
    expect(list).not.toBeNull()
    expect(button).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(list).toHaveClass('is-open')
  })

  it('opens and closes with the keyboard, and closes on Escape', async () => {
    renderNav()
    const button = screen.getByRole('button', { name: 'Menu' })
    await userEvent.tab()
    await userEvent.tab()
    // The night's sound comes between the logo and the menu, where it is drawn.
    expect(screen.getByRole('button', { name: 'Night sounds' })).toHaveFocus()
    await userEvent.tab()
    expect(button).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(button).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
  })

  it('stays closed after navigating back to the page it was opened on', async () => {
    render(
      <MemoryRouter initialEntries={['/menu']}>
        <Nav />
        <BackButton />
      </MemoryRouter>,
    )
    const toggle = screen.getByRole('button', { name: 'Menu' })
    await userEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByRole('link', { name: 'Story' }))
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(screen.getByRole('button', { name: 'Go back' }))
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes when a link is followed', async () => {
    renderNav()
    const button = screen.getByRole('button', { name: 'Menu' })
    await userEvent.click(button)
    await userEvent.click(screen.getByRole('link', { name: 'Story' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  describe('on scroll', () => {
    afterEach(() => {
      Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    })

    it('slides away while the page goes down and comes back when it goes up', async () => {
      renderNav()
      const header = screen.getByRole('banner')
      expect(header).not.toHaveAttribute('data-hidden')

      scrollTo(600)
      await waitFor(() => expect(header).toHaveAttribute('data-hidden'))

      scrollTo(500)
      await waitFor(() => expect(header).not.toHaveAttribute('data-hidden'))
    })

    it('stays while the menu is open', async () => {
      renderNav()
      const header = screen.getByRole('banner')
      await userEvent.click(screen.getByRole('button', { name: 'Menu' }))

      scrollTo(600)
      await new Promise((resolve) => requestAnimationFrame(resolve))
      expect(header).not.toHaveAttribute('data-hidden')
    })
  })
})

describe('Footer', () => {
  it('carries the honesty note, the legal and staff links, the source and the credit', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    )
    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByText('Umbrista is a design project, not a real café.')).toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
    expect(within(footer).getByRole('link', { name: 'Staff' })).toHaveAttribute('href', '/staff')
    expect(within(footer).getByRole('link', { name: 'Source code' })).toHaveAttribute(
      'href',
      'https://github.com/rehrabbi/umbrista',
    )
    expect(within(footer).getByText('Designed and built by Jireh Rabbi R. Bernardo')).toBeInTheDocument()
  })

  it('makes the last call: the menu, brewing, a table and the list, each named by its label alone', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    )
    const call = screen.getByRole('navigation', { name: 'Last call' })
    const links = within(call).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/menu', '/brew', '/reserve', '/join'])
    expect(links.map((link) => link.querySelector('.footer-row-label')?.textContent)).toEqual([
      'The menu',
      'Brew your own',
      'Reserve a table',
      'Join the list',
    ])
    expect(within(call).getByRole('link', { name: /^Reserve a table/ })).toHaveAttribute('href', '/reserve')
  })

  it('spells the café’s name for the eye only, each letter with its own drip', () => {
    const { container } = render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    )
    const name = container.querySelector('.footer-name')!
    expect(name).toHaveAttribute('aria-hidden', 'true')
    expect(name.textContent).toBe('UMBRISTA')
    const drips = [...name.querySelectorAll<HTMLElement>('.footer-name-letter')].map((letter) => letter.style.getPropertyValue('--drip'))
    expect(new Set(drips).size).toBe(8)
  })
})

describe('SkipLink', () => {
  it('points at the main landmark', () => {
    render(<SkipLink />)
    expect(screen.getByRole('link', { name: 'Skip to the content' })).toHaveAttribute('href', '#main')
  })
})
