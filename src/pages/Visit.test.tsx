import { render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openingWindow } from '../../shared/hours'
import Visit from './Visit'

function hhmm(at: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Lisbon',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at)
}

function renderVisit() {
  return render(
    <MemoryRouter>
      <Visit />
    </MemoryRouter>,
  )
}

describe('Visit', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('gives the address as text', () => {
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'))
    const { container } = renderVisit()
    const address = container.querySelector('address')
    expect(address).not.toBeNull()
    expect(address).toHaveTextContent('Rua das Lanternas 14')
    expect(address).toHaveTextContent('Calvessa')
  })

  it("gives tonight's hours as text, in café time, from the café's own clock", () => {
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'))
    const { opens, closes } = openingWindow('2026-01-15')
    const { container } = renderVisit()
    const hours = screen.getByRole('region', { name: 'Tonight' })
    expect(hours).toHaveTextContent(`Tonight we open at ${hhmm(opens)} and close at 03:00 café time.`)
    const times = [...hours.querySelectorAll('time')].map((time) => time.getAttribute('datetime'))
    expect(times).toContain(opens.toISOString())
    expect(times).toContain(closes.toISOString())
    // The landing's line, too: open now or not yet.
    expect(container).toHaveTextContent(`Opens tonight at ${hhmm(opens)} café time`)
  })

  it('counts the small hours as the night before', () => {
    vi.setSystemTime(new Date('2026-01-16T01:30:00Z'))
    const { opens } = openingWindow('2026-01-15')
    renderVisit()
    const hours = screen.getByRole('region', { name: 'Tonight' })
    expect(hours).toHaveTextContent(`Tonight we open at ${hhmm(opens)} and close at 03:00 café time.`)
    expect(hours).toHaveTextContent('Open now, until 03:00 café time')
  })

  it('draws the map in the page, with a text description', () => {
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'))
    const { container } = renderVisit()
    const map = screen.getByRole('img', { name: 'A map of lower Calvessa, around Umbrista.' })
    expect(map.tagName.toLowerCase()).toBe('svg')
    expect(map).toHaveAccessibleDescription(/Rua das Lanternas/)
    expect(map).toHaveAccessibleDescription(/Night Line/)
    expect(map).toHaveAccessibleDescription(/ferry quay/)
    // No tiles and no requests: nothing in the drawing points anywhere else.
    expect(container.querySelectorAll('svg image, svg [href], svg [xlink\\:href]')).toHaveLength(0)
  })

  it('keeps the map light and drawn in the theme tokens', () => {
    const source = readFileSync('src/pages/visit/CityMap.tsx', 'utf8')
    expect(source.length).toBeLessThan(8000)
    expect(source).not.toMatch(/#[0-9a-f]{3,6}\b/i)
    const css = readFileSync('src/pages/visit/CityMap.css', 'utf8')
    expect(css).toMatch(/var\(--color-signal\)/)
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i)
  })

  it('says how to get there', () => {
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'))
    renderVisit()
    const way = screen.getByRole('region', { name: 'Getting here' })
    expect(within(way).getByText(/^By tram/)).toHaveTextContent('Night Line')
    expect(within(way).getByText(/^On foot/)).toBeInTheDocument()
    expect(within(way).getByText(/^Step-free/)).toBeInTheDocument()
  })
})
