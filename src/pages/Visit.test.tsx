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
    // Said once, not twice: the landing's own line is not repeated word for word.
    expect(container).not.toHaveTextContent('Opens tonight at')
  })

  it('says since when, once tonight has opened', () => {
    const { opens } = openingWindow('2026-01-15')
    vi.setSystemTime(new Date(opens.getTime() + 60_000))
    const { container } = renderVisit()
    const hours = screen.getByRole('region', { name: 'Tonight' })
    expect(hours).toHaveTextContent(`Open tonight since ${hhmm(opens)}, until 03:00 café time.`)
    expect(container).not.toHaveTextContent('Tonight we open at')
    expect(container).not.toHaveTextContent('Open now, until')
  })

  it('counts the small hours as the night before', () => {
    vi.setSystemTime(new Date('2026-01-16T01:30:00Z'))
    const { opens } = openingWindow('2026-01-15')
    renderVisit()
    const hours = screen.getByRole('region', { name: 'Tonight' })
    expect(hours).toHaveTextContent(`Open tonight since ${hhmm(opens)}, until 03:00 café time.`)
  })

  it('draws the map in the page, with a text description', () => {
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'))
    const { container } = renderVisit()
    const map = screen.getByRole('img', { name: 'A map of lower Calvessa, around Umbrista.' })
    expect(map.tagName.toLowerCase()).toBe('svg')
    expect(map).toHaveAccessibleDescription(/Rua das Lanternas/)
    expect(map).toHaveAccessibleDescription(/Night Line/)
    expect(map).toHaveAccessibleDescription(/ferry quay/)
    // The description finishes the walk: from the top of the steps to the café.
    expect(map).toHaveAccessibleDescription(/turn east \(right\) along Rua das Lanternas/)
    expect(map).toHaveAccessibleDescription(/to the café under the lamp/)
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

  it('keeps every label readable on a phone, and drops only the minor ones there', () => {
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'))
    const { container } = renderVisit()
    const minor = [...container.querySelectorAll('svg text.map-label-minor')].map((text) => text.textContent)
    expect(minor.toSorted()).toEqual(['Escadinhas', 'HARBOUR', 'Largo da Maré', 'do Farol'].toSorted())
    const major = [...container.querySelectorAll('svg .map-label text:not(.map-label-minor)')].map((text) => text.textContent)
    expect(major.toSorted()).toEqual(['Ferry quay', 'Lanternas', 'Night Line', 'Rua das Lanternas', 'Umbrista'].toSorted())

    const css = readFileSync('src/pages/visit/CityMap.css', 'utf8')
    // At 375 px the drawing is 343 px wide, 0.572 of its 600 units: 20 units is about 11.4 px.
    const base = css.slice(0, css.indexOf('@media'))
    const sizes = [...base.matchAll(/font-size:\s*(\d+)px/g)].map((match) => Number(match[1]))
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(20)
    expect(base).toMatch(/\.map-label \.map-label-minor \{\s*display: none;/)
  })

  it('draws the streets and the day tram label strong enough to see', () => {
    const css = readFileSync('src/pages/visit/CityMap.css', 'utf8')
    const rule = (selector: string) => {
      const start = css.indexOf(`${selector} {`)
      expect(start).toBeGreaterThan(-1)
      return css.slice(start, css.indexOf('}', start))
    }
    // Rain on Ink is 7.17:1 and Slate on Overcast 6.00:1; nothing may thin them.
    expect(rule('.map-streets path')).toMatch(/stroke: var\(--color-text-quiet\)/)
    expect(rule('.map-street-main')).toMatch(/stroke: var\(--color-text-quiet\)/)
    expect(css).not.toMatch(/opacity/)
    // The day crema is 4.47:1 on Overcast, under 4.5: the day label takes Slate.
    expect(rule(':root[data-time="day"] .map-label .map-label-tram')).toMatch(/fill: var\(--color-text-quiet\)/)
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
