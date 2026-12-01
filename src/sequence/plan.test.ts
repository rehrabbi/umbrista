import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SEQUENCES, type SequenceId } from './manifest'
import { frameUrl, planFrames } from './plan'

describe('planFrames', () => {
  it('spaces a loop evenly from 0 and never keeps its last frame, which equals its first', () => {
    const kept = planFrames(121, 60, true)
    expect(kept).toHaveLength(60)
    expect(kept[0]).toBe(0)
    expect(kept).not.toContain(120)
    // Every step is the same, including the wrap from the last kept frame back to frame 0.
    const steps = kept.map((index, i) => (kept[i + 1] ?? 120) - index)
    expect(new Set(steps)).toEqual(new Set([2]))
  })

  it('keeps both ends of a clip that does not loop', () => {
    const kept = planFrames(241, 120, false)
    expect(kept).toHaveLength(120)
    expect(kept[0]).toBe(0)
    expect(kept.at(-1)).toBe(240)
    expect(new Set(kept).size).toBe(120)
  })

  it('refuses a target the source cannot fill without repeating a frame', () => {
    expect(() => planFrames(121, 121, true)).toThrow(RangeError)
    expect(() => planFrames(121, 122, false)).toThrow(RangeError)
    expect(() => planFrames(121, 1, false)).toThrow(RangeError)
  })
})

describe('frameUrl', () => {
  it('numbers frames from 1 with three digits', () => {
    expect(frameUrl('lantern', 'd', 0)).toBe('/sequences/lantern/d/f001.webp')
    expect(frameUrl('lantern', 'd', 59)).toBe('/sequences/lantern/d/f060.webp')
    expect(frameUrl('hero', 'm', 119)).toBe('/sequences/hero/m/f120.webp')
  })
})

describe('SEQUENCES', () => {
  const entries = Object.entries(SEQUENCES) as [SequenceId, (typeof SEQUENCES)[SequenceId]][]

  it('gives every sequence at least two frames and a width for both tiers', () => {
    expect(entries.length).toBeGreaterThan(0)
    for (const [, entry] of entries) {
      expect(entry.frames).toBeGreaterThanOrEqual(2)
      expect(entry.tiers.d).toBeGreaterThan(0)
      expect(entry.tiers.m).toBeGreaterThan(0)
    }
  })

  it('matches the committed frames: exactly `frames` files in each tier', () => {
    // Vitest runs from the project root; under jsdom import.meta.url is not a file URL.
    const root = join(process.cwd(), 'public', 'sequences')
    for (const [id, entry] of entries) {
      for (const tier of ['d', 'm'] as const) {
        const files = readdirSync(join(root, id, tier)).filter((f) => f.endsWith('.webp')).toSorted()
        expect(files, `${id}/${tier}`).toHaveLength(entry.frames)
        expect(`/sequences/${id}/${tier}/${files.at(-1)}`).toBe(frameUrl(id, tier, entry.frames - 1))
      }
    }
  })
})
