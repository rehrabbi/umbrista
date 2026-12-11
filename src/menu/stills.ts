import type { MenuItem } from '../../shared/menu'
import { MEDIA, type StillName } from '../media/manifest'

/** An item's photograph, if it has one in the media manifest. */
export function stillOf(item: MenuItem): StillName | undefined {
  const name = item.still
  if (name === undefined || !(name in MEDIA)) return undefined
  return MEDIA[name as keyof typeof MEDIA].kind === 'still' ? (name as StillName) : undefined
}

/** What each drink's turn shows, as it was photographed, by the drink's id. */
const DRINK_ALT: Readonly<Record<string, string>> = {
  'last-tram': 'A double espresso with golden crema in a white cup on its saucer.',
  'fog-line': 'A cortado in a ribbed glass, pale foam over the coffee.',
  lantern: 'A flat white in a wide white cup, a rosetta poured on top.',
  sodium: 'A layered latte in a glass mug, curls of orange zest on the foam.',
  'night-ferry': 'Cold brew over one large block of ice, in a cut-glass tumbler.',
  'low-tide': 'Espresso clouding down through ice and tonic in a tall highball.',
  umbra: 'A dark mocha dusted with cocoa, in a speckled charcoal cup.',
  'wet-cobble': 'An iced latte in a tall glass, the espresso swirling down through the milk.',
  'three-oclock': 'An affogato: a scoop of vanilla ice cream in espresso, in a stoneware bowl.',
}

/** A short description of a drink's turn as photographed; its name when there is none. */
export function drinkAlt(item: MenuItem): string {
  return DRINK_ALT[item.id] ?? item.name
}
