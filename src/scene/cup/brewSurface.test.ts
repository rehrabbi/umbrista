import { describe, expect, it } from 'vitest'
import { MILKS } from '../../../shared/brew'
import { SEQUENCES } from '../../sequence/manifest'
import { sequenceForMilk } from './brewSurface'

describe('sequenceForMilk', () => {
  it('shows the espresso’s crema without milk', () => {
    expect(sequenceForMilk('none')).toBe('cup-crema')
  })

  it('shows the milk blooming through the crema for a spot of foam', () => {
    expect(sequenceForMilk('spot')).toBe('cup-bloom')
  })

  it('shows the rosetta for poured milk, whole or oat', () => {
    expect(sequenceForMilk('whole')).toBe('cup-rosetta')
    expect(sequenceForMilk('oat')).toBe('cup-rosetta')
  })

  it('shows the crema for a milk it does not know', () => {
    expect(sequenceForMilk('goat')).toBe('cup-crema')
    expect(sequenceForMilk('')).toBe('cup-crema')
  })

  it('gives every milk on offer a cup whose frames match the others’, so one frame index is one angle in all', () => {
    const cups = MILKS.map((milk) => SEQUENCES[sequenceForMilk(milk.id)])
    for (const cup of cups) {
      expect(cup).toEqual(SEQUENCES['cup-crema'])
      expect(cup.loop).toBe(true)
    }
  })
})
