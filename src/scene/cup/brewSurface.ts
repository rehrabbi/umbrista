/*
 * Brew-your-own's cup: which turn of the cup a drink shows. Only the milk moves the picture (owner
 * decision, 2026-12-02): no milk shows the espresso's crema, a spot of foam the milk blooming up
 * through it, poured milk (whole or oat) the rosetta. The beans, the roast and the method change
 * the words and the price, never the cup. All three were filmed from the same angle on the same
 * set, so one frame index is one angle in each, and a turned cup stays turned when the milk changes.
 */

export type CupSequence = 'cup-crema' | 'cup-bloom' | 'cup-rosetta'

const BY_MILK: Readonly<Record<string, CupSequence>> = {
  none: 'cup-crema',
  spot: 'cup-bloom',
  whole: 'cup-rosetta',
  oat: 'cup-rosetta',
}

/** The cup's sequence for a milk, by its id in shared/brew.ts; the crema for one it does not know. */
export function sequenceForMilk(milk: string): CupSequence {
  return Object.hasOwn(BY_MILK, milk) ? BY_MILK[milk]! : 'cup-crema'
}
