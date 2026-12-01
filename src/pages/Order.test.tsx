import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatTotal } from '../../shared/money'
import { CartProvider } from '../cart/CartProvider'
import { CART_KEY, type CartLine } from '../cart/cartStore'
import { CONFIRMATION_HONESTY } from '../ui/Confirmation'
import { Toaster } from '../ui/Toast'
import { clearToasts } from '../ui/toast-store'
import Order from './Order'

/** 21:05 café time on 1 December 2026. */
const EVENING = new Date('2026-12-01T21:05:00Z')
/** 02:50: too late to order anything tonight. */
const NEAR_CLOSE = new Date('2026-12-02T02:50:00Z')

const BREW = { beans: 'sidamo', roast: 'light', method: 'lungo', milk: 'oat', name: 'Small hours' } as const
const CART: CartLine[] = [
  { id: 'fog-line', itemId: 'fog-line', name: 'Fog Line', unitPrice: 340, qty: 2 },
  { id: 'custom:sidamo:light:lungo:oat:Small hours', itemId: 'custom', name: 'Small hours', options: BREW, unitPrice: 460, qty: 1 },
]

function renderOrder() {
  return render(
    <MemoryRouter>
      <CartProvider>
        <Order />
      </CartProvider>
      <Toaster />
    </MemoryRouter>,
  )
}

function fill({ pickup = '22:00', name = 'Ines Duarte', phone = '912 345 678' } = {}) {
  fireEvent.change(screen.getByLabelText(/^Pickup time/), { target: { value: pickup } })
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: phone } })
}

const place = () => fireEvent.click(screen.getByRole('button', { name: 'Place the order' }))

function reply(body: unknown, status = 201) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const storedCart = () => sessionStorage.getItem(CART_KEY)

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(EVENING)
  clearToasts()
  sessionStorage.clear()
  sessionStorage.setItem(CART_KEY, JSON.stringify(CART))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Order ahead', () => {
  it('lists the order with its total, and offers pickup times tonight while the café is open', () => {
    renderOrder()
    const list = screen.getByRole('list', { name: 'Your order' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    expect(list).toHaveTextContent('Fog Line')
    expect(list).toHaveTextContent('Small hours')
    expect(screen.getByText(formatTotal(340 * 2 + 460), { exact: false })).toBeInTheDocument()
    const times = within(screen.getByLabelText(/^Pickup time/))
      .getAllByRole('option')
      .map((option) => option.getAttribute('value'))
    expect(times).toContain('21:30')
    expect(times).toContain('01:30')
    expect(times).not.toContain('21:00')
    expect(times).not.toContain('03:00')
  })

  it('places the order, shows the code, the pickup time, the total and the honesty note, then empties the cart', async () => {
    const fetch = vi.fn().mockResolvedValue(reply({ code: 'UMB-7KQ2XD', pickupAt: '2026-12-01T22:00:00.000Z', total: 1140 }))
    vi.stubGlobal('fetch', fetch)
    renderOrder()
    fill()
    place()

    const heading = await screen.findByRole('heading', { name: 'Your order is in' })
    const confirmation = heading.closest('section')!
    expect(confirmation).toHaveTextContent('UMB-7KQ2XD')
    expect(confirmation).toHaveTextContent('22:00 café time')
    expect(confirmation).toHaveTextContent(formatTotal(1140))
    expect(confirmation).toHaveTextContent(CONFIRMATION_HONESTY)

    const [path, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/orders')
    expect(JSON.parse(String(init.body))).toEqual({
      pickup: '22:00',
      name: 'Ines Duarte',
      phone: '912 345 678',
      lines: [
        { kind: 'item', id: 'fog-line', qty: 2 },
        { kind: 'custom', brew: BREW, qty: 1 },
      ],
    })
    // Never a price: the server prices the order.
    expect(String(init.body)).not.toMatch(/unitPrice|340|460/)
    await waitFor(() => expect(storedCart()).toBeNull())
  })

  it.each([
    ['the network fails', () => vi.fn().mockRejectedValue(new TypeError('Failed to fetch')), /could not reach the café/],
    ['the server fails', () => vi.fn().mockResolvedValue(reply({ error: 'Something went wrong on our side.' }, 500)), /went wrong on our side/],
    ['the visitor is sending too often', () => vi.fn().mockResolvedValue(reply({ error: 'Too many tries.' }, 429)), /Too many tries/],
  ])('keeps the cart and the form when %s, with an error toast that stays until closed', async (_, failing, message) => {
    vi.stubGlobal('fetch', failing())
    renderOrder()
    fill()
    place()

    const alert = await screen.findByRole('alert')
    expect(await within(alert).findByText(message)).toBeInTheDocument()
    expect(JSON.parse(storedCart() ?? '[]')).toHaveLength(2)
    expect(within(screen.getByRole('list', { name: 'Your order' })).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByLabelText(/^Pickup time/)).toHaveValue('22:00')
    expect(screen.getByLabelText('Name')).toHaveValue('Ines Duarte')
    expect(screen.getByLabelText('Phone number')).toHaveValue('912 345 678')
    expect(within(alert).getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  it('keeps the cart when the server refuses the pickup time, and marks it', async () => {
    const refusal = { error: 'Some details need another look.', fields: { pickup: 'Choose a pickup time at least 10 minutes from now.' } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(refusal, 422)))
    renderOrder()
    fill()
    place()
    expect(await screen.findByText(refusal.fields.pickup)).toBeInTheDocument()
    expect(JSON.parse(storedCart() ?? '[]')).toHaveLength(2)
  })

  it('clears a chosen pickup time once it is no longer offered, instead of sending it unseen', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    renderOrder()
    fill({ pickup: '21:30' })
    expect(screen.getByLabelText(/^Pickup time/)).toHaveValue('21:30')
    // A quarter of an hour later 21:30 is too soon to be offered.
    act(() => {
      vi.advanceTimersByTime(15 * 60_000)
    })
    expect(screen.getByLabelText(/^Pickup time/)).toHaveValue('')
    place()
    expect(screen.getByLabelText(/^Pickup time/)).toHaveAccessibleDescription(/Choose a pickup time/)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('ties a problem with the order’s lines to the list, and takes focus to the order', async () => {
    const refusal = { error: 'Some details need another look.', fields: { lines: 'That is not on the menu.' } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(refusal, 422)))
    renderOrder()
    fill()
    place()
    const list = screen.getByRole('list', { name: 'Your order' })
    await waitFor(() => expect(list).toHaveAttribute('aria-invalid', 'true'))
    expect(list).toHaveAccessibleDescription('That is not on the menu.')
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Your order' })).toHaveFocus())
    fireEvent.click(screen.getByRole('button', { name: 'Remove Fog Line' }))
    expect(list).not.toHaveAttribute('aria-invalid')
  })

  it('takes a line out of the order', () => {
    renderOrder()
    fireEvent.click(screen.getByRole('button', { name: 'Remove Fog Line' }))
    expect(within(screen.getByRole('list', { name: 'Your order' })).getAllByRole('listitem')).toHaveLength(1)
  })

  it('points to the menu and Brew-your-own when the order is empty', () => {
    sessionStorage.clear()
    renderOrder()
    expect(screen.getByText(/Your order is empty/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'the menu' })).toHaveAttribute('href', '/menu')
    expect(screen.getByRole('link', { name: 'brew your own' })).toHaveAttribute('href', '/brew')
    expect(screen.queryByRole('button', { name: 'Place the order' })).not.toBeInTheDocument()
  })

  it('says ordering has closed for tonight in the last minutes before 03:00', () => {
    vi.setSystemTime(NEAR_CLOSE)
    renderOrder()
    expect(screen.getByText(/closed for tonight/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Place the order' })).not.toBeInTheDocument()
  })
})
