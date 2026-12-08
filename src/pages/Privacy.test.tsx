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
    const lede = screen.getByText(/portfolio project for an invented café/)
    expect(lede).toHaveTextContent('Nothing here is for sale.')
    expect(lede).toHaveTextContent(
      'Umbrista is a portfolio project for an invented café. Nothing here is for sale. The forms save what you type, so this page says exactly what is kept, where, and for how long.',
    )
  })

  it('is in the present tense: it does not speak of the forms as not yet live', () => {
    const { container } = renderPrivacy()
    expect(container).not.toHaveTextContent('Once the forms are live')
    expect(container).not.toHaveTextContent('Until then')
  })

  it('names the reservation code and the sign-up date among what is stored', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    expect(within(stored).getByText('Reservations', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
      'The night, the time, the party size, your name, your phone number, and the reservation code.',
    )
    expect(within(stored).getByText('Sign-ups', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
      'The email address you give to join the list, and when you joined. Nothing else.',
    )
  })

  it('lists what is stored: reservations, orders, sign-ups, sessions, rate limits and the cart', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    for (const what of ['Reservations', 'Orders', 'Sign-ups', 'Staff and demo sessions', 'Rate limits', 'Your cart']) {
      expect(within(stored).getByText(what, { selector: 'dt' })).toBeInTheDocument()
    }
    expect(stored).toHaveTextContent('session storage')
    expect(within(stored).getByText(CART_KEY, { selector: 'code' })).toBeInTheDocument()
    expect(stored).toHaveTextContent('Reservations, orders, sign-ups, sessions and rate limits are stored as described below.')
  })

  it('asks for a phone number, never an email, for reservations and orders', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    for (const what of ['Reservations', 'Orders']) {
      const details = within(stored).getByText(what, { selector: 'dt' }).nextElementSibling
      expect(details).toHaveTextContent('your phone number')
      expect(details).not.toHaveTextContent(/email/i)
    }
  })

  it('says a session code identifies the session to the server and carries no personal data', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    const sessions = within(stored).getByText('Staff and demo sessions', { selector: 'dt' }).nextElementSibling
    expect(sessions).toHaveTextContent('a cookie that scripts cannot read')
    expect(sessions).toHaveTextContent('which staff member signed in')
    expect(sessions).toHaveTextContent('The code itself carries no personal data.')
  })

  it('says a demo session needs no account and shows only invented records', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    const sessions = within(stored).getByText('Staff and demo sessions', { selector: 'dt' }).nextElementSibling
    expect(sessions).toHaveTextContent('A demo session belongs to no one: it needs no account, holds no personal data and shows only invented records.')
  })

  it('says what a staff account holds: a name, an email address and a bcrypt hash of the password', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    const accounts = within(stored).getByText('Staff accounts', { selector: 'dt' }).nextElementSibling
    expect(accounts).toHaveTextContent('name, email address and a bcrypt hash of their password')
    expect(accounts).toHaveTextContent('never the password itself')
  })

  it('says a staff action records which staff member changed a status and when, kept with the record', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    const actions = within(stored).getByText('Staff actions', { selector: 'dt' }).nextElementSibling
    expect(actions).toHaveTextContent('which staff member changed it and when')
    expect(actions).toHaveTextContent('kept as long as the reservation or order itself')
  })

  it('says rate limits keep a keyed hash of the network address, never the address', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    const limits = within(stored).getByText('Rate limits', { selector: 'dt' }).nextElementSibling
    expect(limits).toHaveTextContent('never stores your IP address')
    expect(limits).toHaveTextContent('HMAC-SHA-256')
    expect(limits).toHaveTextContent('/64')
  })

  it('says staff sign-ins are also counted per email address, kept only as a keyed hash', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    const limits = within(stored).getByText('Rate limits', { selector: 'dt' }).nextElementSibling
    expect(limits).toHaveTextContent(
      'Sign-in attempts on the staff page are also counted per email address, stored only as a one-way keyed hash of it.',
    )
  })

  it('says repeat protection keeps a random key, the reply and a keyed hash, never the details', () => {
    renderPrivacy()
    const stored = screen.getByRole('region', { name: 'What is stored' })
    const repeat = within(stored).getByText('Repeat protection', { selector: 'dt' }).nextElementSibling
    expect(repeat).toHaveTextContent('a random key')
    expect(repeat).toHaveTextContent('one-way keyed hash of what was sent')
    expect(repeat).toHaveTextContent('never the details themselves')
  })

  it('says where: Neon and Vercel, and nowhere else', () => {
    renderPrivacy()
    const where = screen.getByRole('region', { name: 'Where it is kept' })
    expect(where).toHaveTextContent('Neon (the database)')
    expect(where).toHaveTextContent('Vercel (hosting and serverless functions)')
    expect(where).not.toHaveTextContent('In two places only')
    expect(where).toHaveTextContent('short-lived request logs under its own policy')
    expect(within(where).getByRole('link', { name: 'Vercel’s privacy policy' })).toHaveAttribute(
      'href',
      'https://vercel.com/legal/privacy-policy',
    )
    expect(where).toHaveTextContent('Nothing is sent to any other third party.')
  })

  it('says a job deletes what has passed these limits every night', () => {
    renderPrivacy()
    const howLong = screen.getByRole('region', { name: 'How long it is kept' })
    expect(howLong).toHaveTextContent('Every night after closing, a scheduled job deletes whatever has passed these limits.')
  })

  it('gives the retention values exactly', () => {
    renderPrivacy()
    const howLong = screen.getByRole('region', { name: 'How long it is kept' })
    const pairs = [...howLong.querySelectorAll('dt')].map((term) => [term.textContent, term.nextElementSibling?.textContent])
    expect(pairs).toEqual([
      ['Reservations and orders', 'Deleted 30 days after their night.'],
      ['Sign-ups', 'Kept until you ask for them to be deleted.'],
      ['Staff sessions', 'Stop working after 7 days, then deleted by the next nightly run.'],
      ['Demo sessions', 'Stop working after 2 hours, then deleted by the next nightly run.'],
      ['Rate limits', 'Kept for at least 24 hours, then deleted by the next nightly run, so never more than two days.'],
      ['Repeat protection', 'Kept for at least 24 hours, then deleted by the next nightly run, so never more than two days.'],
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
