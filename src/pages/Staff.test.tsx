import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OrderRow, ReservationRow, SubscriberRow } from '../../shared/staff'
import { Toaster } from '../ui/Toast'
import { clearToasts } from '../ui/toast-store'
import Staff from './Staff'

const TONIGHT = '2026-12-01'

const RESERVATIONS: ReservationRow[] = [
  {
    id: 'r1',
    code: 'UMB-FAST22',
    night: TONIGHT,
    arrivesAt: '2026-12-01T21:30:00.000Z',
    party: 3,
    name: 'Ines Duarte',
    phone: '912 345 678',
    status: 'booked',
  },
  {
    id: 'r2',
    code: 'UMB-NEXT22',
    night: '2026-12-03',
    arrivesAt: '2026-12-03T20:00:00.000Z',
    party: 2,
    name: 'Teo Vale',
    phone: '912 000 111',
    status: 'seated',
  },
]

const ORDERS: OrderRow[] = [
  {
    id: 'o1',
    code: 'UMB-BREW22',
    night: TONIGHT,
    pickupAt: '2026-12-01T22:00:00.000Z',
    name: 'Rui Mar',
    phone: '912 111 222',
    total: 680,
    status: 'placed',
    lines: [{ name: 'Fog Line', qty: 2 }],
  },
]

const SUBSCRIBERS: SubscriberRow[] = [{ id: 's1', email: 'guest@example.com', joinedAt: '2026-11-30T10:00:00.000Z' }]

function reply(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
  if (body === undefined) return new Response(null, { status, headers })
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
}

type Route = (init?: RequestInit) => Response | Promise<Response>

/** A stand-in for the staff functions: each `METHOD path` answers with its route. */
function server(routes: Record<string, Route>) {
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    const route = routes[`${init?.method ?? 'GET'} ${path}`]
    if (!route) throw new Error(`No route for ${init?.method ?? 'GET'} ${path}`)
    return route(init)
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

const LISTS: Record<string, Route> = {
  'GET /api/staff/list?kind=reservations': () => reply(200, { tonight: TONIGHT, rows: RESERVATIONS, truncated: false }),
  'GET /api/staff/list?kind=orders': () => reply(200, { tonight: TONIGHT, rows: ORDERS, truncated: false }),
  'GET /api/staff/list?kind=subscribers': () => reply(200, { tonight: TONIGHT, rows: SUBSCRIBERS, truncated: false }),
}

const signedIn: Record<string, Route> = { 'GET /api/staff/me': () => reply(200, { demo: false, name: 'Mara Quint' }), ...LISTS }

function renderStaff() {
  return render(
    <MemoryRouter initialEntries={['/staff']}>
      <Staff />
      <Toaster />
    </MemoryRouter>,
  )
}

/** The body of the request sent as `METHOD path`. */
function sent(fetch: ReturnType<typeof server>, key: string): unknown {
  const call = fetch.mock.calls.find(([path, init]) => `${init?.method ?? 'GET'} ${path}` === key)
  return call ? JSON.parse(String(call[1]?.body)) : undefined
}

beforeEach(() => {
  clearToasts()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Staff, signed out', () => {
  it('offers a sign-in form with labelled fields a password manager can fill, under one h1', async () => {
    server({ 'GET /api/staff/me': () => reply(401, { error: 'Please sign in first.' }) })
    renderStaff()
    const email = await screen.findByLabelText('Email address')
    const password = screen.getByLabelText('Password')
    expect(email).toHaveAttribute('type', 'email')
    expect(email).toHaveAttribute('autocomplete', 'username')
    expect(password).toHaveAttribute('type', 'password')
    expect(password).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Staff' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute('type', 'submit')
  })

  it('asks search engines not to index the page', async () => {
    server({ 'GET /api/staff/me': () => reply(401, {}) })
    renderStaff()
    await screen.findByLabelText('Email address')
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  it('checks both fields before sending anything', async () => {
    const fetch = server({ 'GET /api/staff/me': () => reply(401, {}) })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect(screen.getByLabelText('Email address')).toHaveAccessibleDescription('Enter your email address.')
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('announces a wrong email or password, and keeps the email', async () => {
    server({
      'GET /api/staff/me': () => reply(401, {}),
      'POST /api/staff/login': () => reply(401, { error: 'That email and password do not match.' }),
    })
    renderStaff()
    await userEvent.type(await screen.findByLabelText('Email address'), 'mara@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'not the password')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    const alert = await screen.findByText('That email and password do not match.')
    expect(alert).toHaveAttribute('role', 'alert')
    expect(screen.getByLabelText('Email address')).toHaveValue('mara@example.com')
  })

  it('signs in, then names the staff member and shows the three lists', async () => {
    let session = false
    const fetch = server({
      ...LISTS,
      'GET /api/staff/me': () => (session ? reply(200, { demo: false, name: 'Mara Quint' }) : reply(401, {})),
      'POST /api/staff/login': () => {
        session = true
        return reply(204)
      },
    })
    renderStaff()
    await userEvent.type(await screen.findByLabelText('Email address'), 'mara@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery staple')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText(/Signed in as/)).toHaveTextContent('Signed in as Mara Quint.')
    expect(sent(fetch, 'POST /api/staff/login')).toEqual({ email: 'mara@example.com', password: 'correct horse battery staple' })
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })
})

describe('Staff, signed out, when the session check after sign-in fails', () => {
  for (const [what, me] of [
    ['answers 401', () => reply(401, { error: 'Please sign in first.' })],
    ['fails on the server', () => reply(500, { error: 'Something went wrong on our side.' })],
  ] as const) {
    it(`says so and frees the form when the check ${what}`, async () => {
      let signedInOnce = false
      server({
        'GET /api/staff/me': () => (signedInOnce ? me() : reply(401, {})),
        'POST /api/staff/login': () => {
          signedInOnce = true
          return reply(204)
        },
      })
      renderStaff()
      await userEvent.type(await screen.findByLabelText('Email address'), 'mara@example.com')
      await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery staple')
      const button = screen.getByRole('button', { name: 'Sign in' })
      await userEvent.click(button)

      const alert = await screen.findByText(/sign in did not finish|went wrong on our side/i, { selector: '[role="alert"]' })
      expect(alert).toBeInTheDocument()
      await waitFor(() => expect(button).not.toHaveAttribute('aria-busy'))
      expect(button).not.toHaveAttribute('aria-disabled')
      expect(screen.getByLabelText('Email address')).toHaveValue('mara@example.com')
    })
  }
})

describe('Staff, signed in', () => {
  it('shows three tables, each named by its caption, tonight first', async () => {
    server(signedIn)
    renderStaff()
    const reservations = await screen.findByRole('table', { name: 'Reservations' })
    const orders = screen.getByRole('table', { name: 'Orders' })
    const list = screen.getByRole('table', { name: 'The list' })
    for (const table of [reservations, orders, list]) expect(table.querySelector('caption')).not.toBeNull()

    expect(await within(reservations).findByRole('rowheader', { name: 'UMB-FAST22' })).toBeInTheDocument()
    const rows = within(reservations).getAllByRole('row')
    // The header row, then tonight's reservation, then the later night's.
    expect(rows[1]).toHaveTextContent('Tonight, Tuesday 1 December')
    expect(rows[1]).toHaveTextContent('21:30')
    expect(rows[1]).toHaveTextContent('UMB-FAST22')
    expect(rows[2]).toHaveTextContent('Thursday 3 December')

    expect(await within(orders).findByText('2 × Fog Line')).toBeInTheDocument()
    expect(within(orders).getByText('6.80 crowns')).toBeInTheDocument()
    expect(await within(list).findByRole('rowheader', { name: 'guest@example.com' })).toBeInTheDocument()
  })

  it('gives each status change a real button named with the code, only where the change is possible', async () => {
    server(signedIn)
    renderStaff()
    const seat = await screen.findByRole('button', { name: 'Seat UMB-FAST22' })
    expect(seat.tagName).toBe('BUTTON')
    expect(seat).toHaveAttribute('type', 'button')
    expect(screen.queryByRole('button', { name: 'Seat UMB-NEXT22' })).toBeNull()
    expect(await screen.findByRole('button', { name: 'Ready UMB-BREW22' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Collected UMB-BREW22' })).toBeInTheDocument()
  })

  it('changes a status from the keyboard, and shows it only after the server’s 204', async () => {
    let answer: ((response: Response) => void) | undefined
    const fetch = server({
      ...signedIn,
      'POST /api/staff/update': () => new Promise<Response>((resolve) => (answer = resolve)),
    })
    renderStaff()
    const seat = await screen.findByRole('button', { name: 'Seat UMB-FAST22' })
    const row = seat.closest('tr')!
    seat.focus()
    await userEvent.keyboard('{Enter}')
    expect(sent(fetch, 'POST /api/staff/update')).toEqual({ kind: 'reservations', id: 'r1', status: 'seated' })
    expect(row).toHaveTextContent('Booked')

    answer?.(reply(204))
    await waitFor(() => expect(row).toHaveTextContent('Seated'))
    expect(screen.queryByRole('button', { name: 'Seat UMB-FAST22' })).toBeNull()
  })

  it('after seating, keeps focus on the row and announces the change politely', async () => {
    server({ ...signedIn, 'POST /api/staff/update': () => reply(204) })
    renderStaff()
    const seat = await screen.findByRole('button', { name: 'Seat UMB-FAST22' })
    seat.focus()
    await userEvent.keyboard('{Enter}')
    const header = await screen.findByRole('rowheader', { name: 'UMB-FAST22' })
    await waitFor(() => expect(document.activeElement).toBe(header))
    expect(within(screen.getByRole('status')).getByText('Table UMB-FAST22 seated.')).toBeInTheDocument()
  })

  it('after Ready, moves focus to the order’s next action and announces it', async () => {
    server({ ...signedIn, 'POST /api/staff/update': () => reply(204) })
    renderStaff()
    const ready = await screen.findByRole('button', { name: 'Ready UMB-BREW22' })
    ready.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Collected UMB-BREW22' })))
    expect(within(screen.getByRole('status')).getByText('Order UMB-BREW22 ready.')).toBeInTheDocument()
  })

  it('leaves the row as it was when the change is refused, and says so', async () => {
    server({ ...signedIn, 'POST /api/staff/update': () => reply(422, { error: 'Some details need another look.' }) })
    renderStaff()
    const ready = await screen.findByRole('button', { name: 'Ready UMB-BREW22' })
    await userEvent.click(ready)
    expect(await within(screen.getByRole('alert')).findByText(/Some details need another look/)).toBeInTheDocument()
    expect(ready.closest('tr')).toHaveTextContent('Placed')
    expect(screen.getByRole('button', { name: 'Ready UMB-BREW22' })).toBeInTheDocument()
  })

  it('loads the list again after a refused change, so the row shows what the server has', async () => {
    let collected = false
    server({
      ...signedIn,
      'GET /api/staff/list?kind=orders': () =>
        reply(200, { tonight: TONIGHT, rows: ORDERS.map((order) => ({ ...order, status: collected ? 'collected' : order.status })) }),
      'POST /api/staff/update': () => {
        // Someone else collected it a moment ago.
        collected = true
        return reply(422, { error: 'Some details need another look.' })
      },
    })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Ready UMB-BREW22' }))
    const row = screen.getByRole('rowheader', { name: 'UMB-BREW22' }).closest('tr')!
    await waitFor(() => expect(row).toHaveTextContent('Collected'))
    expect(screen.queryByRole('button', { name: 'Ready UMB-BREW22' })).toBeNull()
  })

  it('says under the caption when the server sent only the first 200 (audit L8)', async () => {
    server({ ...signedIn, 'GET /api/staff/list?kind=reservations': () => reply(200, { tonight: TONIGHT, rows: RESERVATIONS, truncated: true }) })
    renderStaff()
    const reservations = await screen.findByRole('table', { name: 'Reservations' })
    const note = await within(reservations).findByText('Showing the first 200. More are not shown.')
    expect(reservations.querySelector('caption')).toContainElement(note)
    expect(reservations).toHaveAccessibleDescription('Showing the first 200. More are not shown.')
    expect(screen.getByRole('region', { name: 'Reservations' })).toBeInTheDocument()
    await within(screen.getByRole('table', { name: 'The list' })).findByRole('rowheader', { name: 'guest@example.com' })
    expect(screen.getAllByText('Showing the first 200. More are not shown.')).toHaveLength(1)
  })

  it('says nothing about a cut when every row was sent', async () => {
    server(signedIn)
    renderStaff()
    const reservations = await screen.findByRole('table', { name: 'Reservations' })
    await within(reservations).findByRole('rowheader', { name: 'UMB-FAST22' })
    expect(screen.queryByText(/Showing the first/)).toBeNull()
    expect(reservations).not.toHaveAttribute('aria-describedby')
  })

  it('has a Refresh button for each list that loads it again', async () => {
    let more = false
    const fetch = server({
      ...signedIn,
      'GET /api/staff/list?kind=subscribers': () =>
        reply(200, { tonight: TONIGHT, rows: more ? [...SUBSCRIBERS, { id: 's2', email: 'late@example.com', joinedAt: '2026-12-01T21:00:00.000Z' }] : SUBSCRIBERS }),
    })
    renderStaff()
    const list = await screen.findByRole('table', { name: 'The list' })
    await within(list).findByRole('rowheader', { name: 'guest@example.com' })
    expect(screen.getByRole('button', { name: 'Refresh Reservations' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh Orders' })).toBeInTheDocument()
    more = true
    await userEvent.click(screen.getByRole('button', { name: 'Refresh The list' }))
    expect(await within(list).findByRole('rowheader', { name: 'late@example.com' })).toBeInTheDocument()
    expect(fetch.mock.calls.filter(([path]) => path === '/api/staff/list?kind=subscribers')).toHaveLength(2)
  })

  it('signs out, and shows the sign-in form again', async () => {
    const fetch = server({ ...signedIn, 'POST /api/staff/logout': () => reply(204) })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByLabelText('Email address')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(fetch.mock.calls.some(([path, init]) => path === '/api/staff/logout' && init?.method === 'POST')).toBe(true)
  })

  it('goes back to sign-in when the session has ended', async () => {
    server({ ...signedIn, 'POST /api/staff/update': () => reply(401, { error: 'Please sign in first.' }) })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Seat UMB-FAST22' }))
    expect(await screen.findByLabelText('Email address')).toBeInTheDocument()
    expect(screen.getByText('Your session has ended. Please sign in again.')).toBeInTheDocument()
  })
})

const DEMO_BANNER = 'This is the demo: invented records, reset every night.'

const inDemo: Record<string, Route> = { 'GET /api/staff/me': () => reply(200, { demo: true, name: 'Demo' }), ...LISTS }

describe('Staff, the demo', () => {
  it('offers “Try the staff view” beside the sign-in form, saying it opens invented records with no account', async () => {
    server({ 'GET /api/staff/me': () => reply(401, {}) })
    renderStaff()
    const button = await screen.findByRole('button', { name: 'Try the staff view' })
    expect(button).toHaveAttribute('type', 'button')
    const entry = button.closest('section')!
    expect(entry).toHaveTextContent('invented')
    expect(entry).toHaveTextContent('no account')
    expect(screen.getByLabelText('Email address')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('starts the demo and shows the staff view with the demo banner', async () => {
    let demo = false
    const fetch = server({
      ...LISTS,
      'GET /api/staff/me': () => (demo ? reply(200, { demo: true, name: 'Demo' }) : reply(401, {})),
      'POST /api/staff/demo': () => {
        demo = true
        return reply(204)
      },
    })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Try the staff view' }))
    const banner = await screen.findByRole('region', { name: 'Demo' })
    expect(banner).toHaveTextContent(DEMO_BANNER)
    expect(sent(fetch, 'POST /api/staff/demo')).toEqual({})
    expect(await screen.findByRole('table', { name: 'Reservations' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Email address')).toBeNull()
    expect(screen.queryByText(/Signed in as/)).toBeNull()
  })

  it('shows the banner on the demo screen whenever a demo session is open, with the same tables and buttons', async () => {
    server(inDemo)
    renderStaff()
    expect(await screen.findByRole('region', { name: 'Demo' })).toHaveTextContent(DEMO_BANNER)
    expect(await screen.findByRole('button', { name: 'Seat UMB-FAST22' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Orders' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'The list' })).toBeInTheDocument()
  })

  it('never shows the banner to a real staff session', async () => {
    server(signedIn)
    renderStaff()
    await screen.findByRole('table', { name: 'Reservations' })
    expect(screen.queryByRole('region', { name: 'Demo' })).toBeNull()
    expect(screen.queryByText(DEMO_BANNER)).toBeNull()
  })

  it('leaves the demo, and shows the sign-in form again', async () => {
    const fetch = server({ ...inDemo, 'POST /api/staff/logout': () => reply(204) })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Leave the demo' }))
    expect(await screen.findByLabelText('Email address')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Demo' })).toBeNull()
    expect(fetch.mock.calls.some(([path, init]) => path === '/api/staff/logout' && init?.method === 'POST')).toBe(true)
  })

  it('says why the demo did not start, and frees the button', async () => {
    server({
      'GET /api/staff/me': () => reply(401, {}),
      'POST /api/staff/demo': () => reply(429, { error: 'Too many tries for now. Please wait a little and try again.' }, { 'Retry-After': '600' }),
    })
    renderStaff()
    const button = await screen.findByRole('button', { name: 'Try the staff view' })
    await userEvent.click(button)
    const alert = await screen.findByText(/Please wait about 10 minutes/, { selector: '[role="alert"]' })
    expect(alert).toBeInTheDocument()
    await waitFor(() => expect(button).not.toHaveAttribute('aria-busy'))
    expect(screen.queryByRole('region', { name: 'Demo' })).toBeNull()
  })
})

describe('Staff, where focus goes when the view changes', () => {
  it('moves focus to the demo banner once the demo starts', async () => {
    let demo = false
    server({
      ...LISTS,
      'GET /api/staff/me': () => (demo ? reply(200, { demo: true, name: 'Demo' }) : reply(401, {})),
      'POST /api/staff/demo': () => {
        demo = true
        return reply(204)
      },
    })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Try the staff view' }))
    const banner = await screen.findByRole('region', { name: 'Demo' })
    await waitFor(() => expect(document.activeElement).toBe(banner))
  })

  it('moves focus to the sign-in form’s first field once the demo is left', async () => {
    server({ ...inDemo, 'POST /api/staff/logout': () => reply(204) })
    renderStaff()
    await userEvent.click(await screen.findByRole('button', { name: 'Leave the demo' }))
    const email = await screen.findByLabelText('Email address')
    await waitFor(() => expect(document.activeElement).toBe(email))
  })

  it('moves focus to who is signed in once a staff member signs in, and back to the form on signing out', async () => {
    let session = false
    server({
      ...LISTS,
      'GET /api/staff/me': () => (session ? reply(200, { demo: false, name: 'Mara Quint' }) : reply(401, {})),
      'POST /api/staff/login': () => {
        session = true
        return reply(204)
      },
      'POST /api/staff/logout': () => reply(204),
    })
    renderStaff()
    await userEvent.type(await screen.findByLabelText('Email address'), 'mara@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'correct horse battery staple')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    const who = (await screen.findByText(/Signed in as/)).closest<HTMLElement>('.staff-who')
    await waitFor(() => expect(document.activeElement).toBe(who))

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    const email = await screen.findByLabelText('Email address')
    await waitFor(() => expect(document.activeElement).toBe(email))
  })

  it('leaves focus alone when the page first opens', async () => {
    server(inDemo)
    renderStaff()
    const banner = await screen.findByRole('region', { name: 'Demo' })
    await screen.findByRole('button', { name: 'Seat UMB-FAST22' })
    expect(document.activeElement).not.toBe(banner)
  })
})
