import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOKING_MESSAGES } from '../../shared/booking'
import { CONFIRMATION_HONESTY } from '../ui/Confirmation'
import { Toaster } from '../ui/Toast'
import { TOAST_DURATION_MS, clearToasts } from '../ui/toast-store'
import Reserve from './Reserve'

/** 21:05 café time on Tuesday 1 December 2026. */
const EVENING = new Date('2026-12-01T21:05:00Z')

function renderReserve() {
  return render(
    <MemoryRouter>
      <Reserve />
      <Toaster />
    </MemoryRouter>,
  )
}

function fill({ night = '2026-12-03', time = '21:00', party = '4', name = 'Ines Duarte', phone = '+351 912 345 678' } = {}) {
  fireEvent.change(screen.getByLabelText('Night'), { target: { value: night } })
  fireEvent.change(screen.getByLabelText(/^Time/), { target: { value: time } })
  fireEvent.change(screen.getByLabelText('How many of you'), { target: { value: party } })
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: phone } })
}

const book = () => fireEvent.click(screen.getByRole('button', { name: 'Book the table' }))

function created(body: unknown, status = 201) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(EVENING)
  clearToasts()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Reserve', () => {
  it('offers tonight and the next 30 nights, and only times while the café is open', () => {
    renderReserve()
    const nights = within(screen.getByLabelText('Night')).getAllByRole('option')
    expect(nights).toHaveLength(31)
    expect(nights[0]).toHaveTextContent(/^Tonight/)
    expect(nights[0]).toHaveValue('2026-12-01')
    fireEvent.change(screen.getByLabelText('Night'), { target: { value: '2026-12-03' } })
    const times = within(screen.getByLabelText(/^Time/)).getAllByRole('option').map((option) => option.getAttribute('value'))
    expect(times).toContain('21:00')
    expect(times).toContain('01:30')
    expect(times).not.toContain('03:00')
    expect(times).not.toContain('12:00')
  })

  it('clears a chosen time that the newly chosen night does not offer', () => {
    renderReserve()
    fireEvent.change(screen.getByLabelText('Night'), { target: { value: '2026-12-03' } })
    fireEvent.change(screen.getByLabelText(/^Time/), { target: { value: '18:00' } })
    fireEvent.change(screen.getByLabelText('Night'), { target: { value: '2026-12-01' } })
    expect(screen.getByLabelText(/^Time/)).toHaveValue('')
    fireEvent.change(screen.getByLabelText('Night'), { target: { value: '2026-12-03' } })
    expect(screen.getByLabelText(/^Time/)).toHaveValue('')
  })

  it('books the table and shows the code and the honesty note', async () => {
    const fetch = vi.fn().mockResolvedValue(created({ code: 'UMB-7KQ2XD' }))
    vi.stubGlobal('fetch', fetch)
    renderReserve()
    fill()
    book()

    const heading = await screen.findByRole('heading', { name: 'Your table is booked' })
    const confirmation = heading.closest('section')!
    expect(confirmation).toHaveTextContent('UMB-7KQ2XD')
    expect(confirmation).toHaveTextContent(CONFIRMATION_HONESTY)
    expect(confirmation).toHaveTextContent(/4 people/)
    expect(confirmation).toHaveTextContent(/21:00 café time/)
    await waitFor(() => expect(heading).toHaveFocus())

    const [path, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/reservations')
    expect(JSON.parse(String(init.body))).toEqual({ night: '2026-12-03', time: '21:00', party: 4, name: 'Ines Duarte', phone: '+351 912 345 678' })
    expect(new Headers(init.headers).get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('marks the fields to fix before sending anything', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    renderReserve()
    fill({ name: ' ', phone: '12' })
    book()
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Tell us a name to put it under.')
    expect(screen.getByLabelText('Phone number')).toHaveAttribute('aria-invalid', 'true')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('shows the server’s field messages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(created({ error: 'Some details need another look.', fields: { time: BOOKING_MESSAGES.timeClosed } }, 422)))
    renderReserve()
    fill()
    book()
    expect(await screen.findByText(BOOKING_MESSAGES.timeClosed)).toBeInTheDocument()
    expect(screen.getByLabelText(/^Time/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps every value after a network failure, with an error toast that stays until closed, and resends the same request (Review Focus 4)', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(created({ code: 'UMB-7KQ2XD' }))
    vi.stubGlobal('fetch', fetch)
    renderReserve()
    fill()
    book()

    const alert = await screen.findByRole('alert')
    expect(await within(alert).findByText(/could not reach the café/)).toBeInTheDocument()
    expect(screen.getByLabelText('Night')).toHaveValue('2026-12-03')
    expect(screen.getByLabelText(/^Time/)).toHaveValue('21:00')
    expect(screen.getByLabelText('How many of you')).toHaveValue('4')
    expect(screen.getByLabelText('Name')).toHaveValue('Ines Duarte')
    expect(screen.getByLabelText('Phone number')).toHaveValue('+351 912 345 678')

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS * 3)
    })
    expect(within(alert).getByText(/could not reach the café/)).toBeInTheDocument()
    fireEvent.click(within(alert).getByRole('button', { name: 'Close' }))
    expect(within(alert).queryByText(/could not reach the café/)).not.toBeInTheDocument()

    book()
    expect(await screen.findByRole('heading', { name: 'Your table is booked' })).toBeInTheDocument()
    const keys = fetch.mock.calls.map(([, init]) => new Headers((init as RequestInit).headers).get('Idempotency-Key'))
    expect(keys[1]).toBe(keys[0])
  })

  it('sends changed details under a new key', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(created({ code: 'UMB-7KQ2XD' }))
    vi.stubGlobal('fetch', fetch)
    renderReserve()
    fill()
    book()
    await screen.findByText(/could not reach the café/)
    fireEvent.change(screen.getByLabelText('How many of you'), { target: { value: '5' } })
    book()
    await screen.findByRole('heading', { name: 'Your table is booked' })
    const keys = fetch.mock.calls.map(([, init]) => new Headers((init as RequestInit).headers).get('Idempotency-Key'))
    expect(keys[1]).not.toBe(keys[0])
  })

  it('sends once however often the button is pressed while a request is out', async () => {
    let answer: (value: Response) => void = () => {}
    const fetch = vi.fn().mockReturnValue(new Promise<Response>((resolve) => (answer = resolve)))
    vi.stubGlobal('fetch', fetch)
    renderReserve()
    fill()
    book()
    book()
    book()
    answer(created({ code: 'UMB-7KQ2XD' }))
    await screen.findByRole('heading', { name: 'Your table is booked' })
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
