import { describe, expect, it } from 'vitest'
import { STAGE_WORDS, stageWordWeight } from './stageWords'

describe("the words on the cup's stage", () => {
  it('give each chapter the cup plays through one word, at its middle', () => {
    expect(STAGE_WORDS.map(({ id, word, middle }) => [id, word, middle])).toEqual([
      ['cup', 'Lamp', 1.5],
      ['dusk', 'Pour', 2.5],
      ['window', 'Rosetta', 3.5],
      ['last-cup', 'Last cup', 4.5],
    ])
  })

  it('stand fully through the middle of their chapter', () => {
    expect(stageWordWeight(2.5, 2.5)).toBe(1)
    expect(stageWordWeight(2.35, 2.5)).toBe(1)
    expect(stageWordWeight(2.65, 2.5)).toBe(1)
  })

  it('ease out before the chapter ends, the same either side', () => {
    const before = stageWordWeight(2.1, 2.5)
    expect(before).toBeGreaterThan(0)
    expect(before).toBeLessThan(1)
    expect(stageWordWeight(2.9, 2.5)).toBeCloseTo(before, 10)
    expect(stageWordWeight(2, 2.5)).toBe(0)
  })

  it('never lay two words over each other', () => {
    for (let journey = 1; journey <= 5; journey += 0.01) {
      const showing = STAGE_WORDS.filter((word) => stageWordWeight(journey, word.middle) > 0)
      expect(showing.length).toBeLessThanOrEqual(1)
    }
  })

  it('show nothing for a journey that is not a number', () => {
    expect(stageWordWeight(Number.NaN, 2.5)).toBe(0)
  })
})
