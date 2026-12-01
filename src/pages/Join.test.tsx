import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '../ui/Toast'
import { clearToasts } from '../ui/toast-store'
import Join from './Join'

function renderJoin() {
  return render(
    <MemoryRouter>
      <Join />
      <Toaster />
    </MemoryRouter>,
  )
}

const join = () => fireEvent.click(screen.getByRole('button', { name: 'Join the list' }))

function reply(body: unknown, status = 201) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  clearToasts()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Join the list', () => {
  it('asks for an email address only, and says no email is ever sent', () => {
    renderJoin()
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.getByLabelText('Email address')).toHaveAttribute('type', 'email')
    expect(screen.getByText(/never send email/)).toBeInTheDocument()
  })

  it('checks the address before sending it', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    renderJoin()
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ines@' } })
    join()
    expect(screen.getByLabelText('Email address')).toHaveAccessibleDescription(/does not look right/)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('confirms on the page with the honesty note, and says where news goes', async () => {
    const fetch = vi.fn().mockResolvedValue(reply({}))
    vi.stubGlobal('fetch', fetch)
    renderJoin()
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: ' ines@example.com ' } })
    join()

    const heading = await screen.findByRole('heading', { name: 'You are on the list' })
    const confirmation = heading.closest('section')!
    expect(confirmation).toHaveTextContent('Umbrista is a design project, not a real café.')
    expect(confirmation).toHaveTextContent(/No email will ever be sent/)
    expect(within(confirmation).getByRole('link', { name: 'the Journal' })).toHaveAttribute('href', '/journal')
    const [path, init] = fetch.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/subscribers')
    expect(JSON.parse(String(init.body))).toEqual({ email: 'ines@example.com' })
  })

  it('keeps the address after a failure, with an error toast', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    renderJoin()
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ines@example.com' } })
    join()
    expect(await within(screen.getByRole('alert')).findByText(/could not reach the café/)).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveValue('ines@example.com')
  })
})
