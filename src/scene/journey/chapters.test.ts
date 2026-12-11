import { describe, expect, it } from 'vitest'
import { MEDIA } from '../../media/manifest'
import { CHAPTERS, chapterAt, chapterIndex } from './chapters'

describe('CHAPTERS', () => {
  it('tells the night in five chapters, in the order the owner chose (2026-11-27)', () => {
    expect(CHAPTERS.map((chapter) => chapter.id)).toEqual(['craft', 'cup', 'dusk', 'window', 'last-cup'])
  })

  it('opens on the craft film, with the promise as its line', () => {
    const [first] = CHAPTERS
    expect(first).toMatchObject({ still: 'steam-loop-poster', loop: 'steam-loop', line: 'We open when the light goes.' })
  })

  it('names only media that exist in public/media, stills as stills and loops as loops', () => {
    for (const chapter of CHAPTERS) {
      if (chapter.still) expect(MEDIA[chapter.still as keyof typeof MEDIA], chapter.id).toMatchObject({ kind: 'still' })
      if (chapter.loop) expect(MEDIA[chapter.loop as keyof typeof MEDIA], chapter.id).toMatchObject({ kind: 'loop' })
    }
  })

  it('puts the street at dusk and the rain window in their chapters', () => {
    expect(CHAPTERS[chapterIndex('dusk')]!.still).toBe('street-dusk')
    expect(CHAPTERS[chapterIndex('window')]!.still).toBe('rain-window')
  })

  it('writes every title and line in the voice: present, short, and never exclaimed', () => {
    for (const chapter of CHAPTERS) {
      expect(chapter.title.trim(), chapter.id).not.toBe('')
      expect(chapter.line.trim(), chapter.id).not.toBe('')
      expect(chapter.line.length, chapter.id).toBeLessThanOrEqual(80)
      expect(`${chapter.title} ${chapter.line}`, chapter.id).not.toContain('!')
    }
  })
})

describe('chapterAt', () => {
  it('splits journey progress into a chapter and the progress through it', () => {
    expect(chapterAt(0)).toEqual({ index: 0, local: 0 })
    expect(chapterAt(0.5)).toEqual({ index: 0, local: 0.5 })
    expect(chapterAt(1.25)).toEqual({ index: 1, local: 0.25 })
  })

  it('holds the ends of the journey instead of running off them', () => {
    expect(chapterAt(-2)).toEqual({ index: 0, local: 0 })
    expect(chapterAt(CHAPTERS.length)).toEqual({ index: CHAPTERS.length - 1, local: 1 })
    expect(chapterAt(99)).toEqual({ index: CHAPTERS.length - 1, local: 1 })
    expect(chapterAt(Number.NaN)).toEqual({ index: 0, local: 0 })
  })
})
