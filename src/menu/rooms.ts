import type { Recipe } from '../../shared/menu'

/*
 * Each drink's room on the menu (the owner's word, 2026-12-20): as the visitor reaches a drink, the
 * page around it slowly takes on the drink's own night tone, a dark colour drawn from the drink and
 * its glass. They are kept dark enough that the page's text reads the same on every one.
 */

/** Each drink's night tone, by its id in shared/menu.ts. */
export const DRINK_TONES: Readonly<Record<string, string>> = {
  'last-tram': '#2a1712',
  'fog-line': '#1d2633',
  lantern: '#2c1f10',
  sodium: '#33210b',
  'night-ferry': '#0c2429',
  'low-tide': '#0e2621',
  umbra: '#1d1424',
  'wet-cobble': '#18202b',
  'three-oclock': '#2b2117',
}

/** One number on a drink's card: what it measures, and the figure with its unit. */
export interface RecipeFigure {
  label: string
  value: string
  unit: string
}

/** A pull is counted in seconds; a long steep (a cold brew's) in hours. */
function time(seconds: number): { value: string; unit: string } {
  if (seconds < 120) return { value: String(seconds), unit: 's' }
  return { value: String(Math.round(seconds / 3600)), unit: 'h' }
}

/** A drink's recipe as its card shows it: grams in, for how long, and how hot. */
export function recipeFigures(recipe: Recipe): RecipeFigure[] {
  return [
    { label: 'Coffee in', value: String(recipe.grams), unit: 'g' },
    { label: recipe.seconds < 120 ? 'Pulled for' : 'Steeped for', ...time(recipe.seconds) },
    { label: 'Water at', value: String(recipe.celsius), unit: '°C' },
  ]
}
