import { describe, expect, it } from 'vitest'
import { DRINKS } from '../../shared/menu'
import { DRINK_TONES, recipeFigures } from './rooms'

/** A colour's relative luminance (WCAG), from #rrggbb. */
function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

describe('the drinks’ rooms', () => {
  it('gives every drink a night tone and a recipe', () => {
    for (const drink of DRINKS) {
      expect(DRINK_TONES[drink.id], drink.id).toMatch(/^#[0-9a-f]{6}$/)
      expect(drink.recipe, drink.id).toBeDefined()
    }
    expect(Object.keys(DRINK_TONES)).toHaveLength(DRINKS.length)
  })

  it('keeps every tone dark enough for the page’s quiet text to read on it (4.5:1)', () => {
    const quiet = luminance('#97a3b8')
    for (const [id, tone] of Object.entries(DRINK_TONES)) {
      expect((quiet + 0.05) / (luminance(tone) + 0.05), id).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('reads a pull in seconds and a cold brew’s steep in hours', () => {
    expect(recipeFigures({ grams: 18, seconds: 28, celsius: 93 })).toEqual([
      { label: 'Coffee in', value: '18', unit: 'g' },
      { label: 'Pulled for', value: '28', unit: 's' },
      { label: 'Water at', value: '93', unit: '°C' },
    ])
    expect(recipeFigures({ grams: 80, seconds: 57600, celsius: 4 })[1]).toEqual({
      label: 'Steeped for',
      value: '16',
      unit: 'h',
    })
  })
})
