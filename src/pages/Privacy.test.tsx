import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CART_KEY } from '../cart/cartStore'
import Privacy from './Privacy'

const ISSUES = 'https://github.com/rehrabbi/umbrista/issues'

function renderPrivacy() {
  return render(
    <MemoryRouter>
      <Privacy />
    </MemoryRouter>,
  )
}

describe('Privacy', () => {
  it('says plainly that this is a portfolio project for an invented café, with nothing for sale', () => {
    renderPrivacy()
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy' })).toBeInTheDocument()
    expect(screen.getByText(/portfolio project for an invented café/)).toHaveTextContent('Nothing here is for sale.')
  })

  it('lists what is stored: reservations, orders, sign-ups, staff sessions and the cart', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    for (const what of ['Reservations', 'Orders', 'Sign-ups', 'Staff sessions', 'Your cart']) {
      expect(within(stored).getByText(what, { selector: 'dt' })).toBeInTheDocument()
    }
    expect(stored).toHaveTextContent('session storage')
    expect(within(stored).getByText(CART_KEY, { selector: 'code' })).toBeInTheDocument()
    expect(stored).toHaveTextContent('once those features are live')
  })

  it('says where: Neon and Vercel, and nowhere else', () => {
    renderPrivacy()
    const where = screen.getByRole('region', { name: 'Where it is kept' })
    expect(where).toHaveTextContent('Neon (the database)')
    expect(where).toHaveTextContent('Vercel (hosting and serverless functions)')
    expect(where).toHaveTextContent('Nothing is sent to third parties.')
  })

  it('gives the retention values exactly', () => {
    renderPrivacy()
    const howLong = screen.getByRole('region', { name: 'How long it is kept' })
    const pairs = [...howLong.querySelectorAll('dt')].map((term) => [term.textContent, term.nextElementSibling?.textContent])
    expect(pairs).toEqual([
      ['Reservations and orders', 'Deleted 30 days after their night.'],
      ['Sign-ups', 'Kept until you ask for them to be deleted.'],
      ['Staff sessions', '7 days.'],
      ['Demo sessions', '2 hours.'],
      ['Your cart', 'Until you close the tab.'],
    ])
  })

  it('says there are no analytics and no trackers', () => {
    renderPrivacy()
    const none = screen.getByRole('region', { name: 'No analytics, no trackers' })
    expect(none).toHaveTextContent('No analytics, no trackers and no advertising.')
  })

  it('takes data requests through a GitHub issue, and warns against putting personal details in it', () => {
    renderPrivacy()
    const requests = screen.getByRole('region', { name: 'Seeing or deleting your data' })
    expect(within(requests).getByRole('link', { name: /issue on the public repository/ })).toHaveAttribute('href', ISSUES)
    expect(requests).toHaveTextContent('Do not put your name, phone number, email address or any other personal detail in the issue.')
    expect(requests).toHaveTextContent('by its night and time')
    expect(requests).toHaveTextContent('another way')
  })
})
