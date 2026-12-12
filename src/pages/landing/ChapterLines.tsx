import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { CHAPTERS, chapterIndex } from '../../scene/journey/chapters'
import './ChapterLines.css'

/*
 * Each chapter's line, set and moved the way its words read (owner decision 2026-12-12): the light
 * goes out and the sign comes on; the lamp warms, the cup settles, the night stretches; the milk
 * falls from high and blooms; the rosetta's leaves sway in one at a time; the café closes and the
 * last cup arrives slowly. The sentence itself is read as text (visually hidden); the drawing of
 * it is for the eye only. The words come from CHAPTERS, and the tests check the drawing still
 * spells each one.
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>

const lineOf = (id: string): string => CHAPTERS[chapterIndex(id)]!.line

/** The sentence as text, and the drawing of it, hidden from assistive technology. */
function Line({ id, state, children }: { id: string; state?: string; children: ReactNode }) {
  return (
    <span className="line" data-line={id} data-state={state}>
      <span className="visually-hidden">{lineOf(id)}</span>
      <span className="line-art" aria-hidden="true">
        {children}
      </span>
    </span>
  )
}

/**
 * Words that wrap, of letters that never do. Each letter carries its place for the CSS: --k its
 * place in the whole piece and --n the piece's letter count; --o how many letters it sits from its
 * word's centre, and --d that distance as a share of the half word (0 at the centre, 1 at the ends).
 */
export function Letters({ text }: { text: string }) {
  const words = text.split(' ')
  const total = words.join('').length
  let place = 0
  return words.map((word, w) => {
    const letters = [...word]
    const centre = (letters.length - 1) / 2
    return (
      <Fragment key={w}>
        {w > 0 && ' '}
        <span className="art-word">
          {letters.map((letter, i) => {
            const style: Vars = {
              '--k': place++,
              '--n': total,
              '--o': centre - i,
              '--d': centre > 0 ? Number((Math.abs(i - centre) / centre).toFixed(3)) : 0,
            }
            return (
              <span key={i} className="art-letter" style={style}>
                {letter}
              </span>
            )
          })}
        </span>
      </Fragment>
    )
  })
}

/** Whole words, numbered from `from` as --w, for lines that move a word at a time. */
function Words({ text, from = 0 }: { text: string; from?: number }) {
  return text.split(' ').map((word, w) => (
    <Fragment key={w}>
      {w > 0 && ' '}
      <span className="art-word" style={{ '--w': from + w } as Vars}>
        {word}
      </span>
    </Fragment>
  ))
}

/** 1. The craft: the light goes out, letter by letter, and the sign comes on. Plays as the page opens. */
export function HeroLine({ motion }: { motion: boolean }) {
  return (
    <Line id="craft" state={motion ? 'playing' : undefined}>
      <span className="hero-sign">
        <Letters text="We open" />
      </span>{' '}
      <span className="hero-when">when</span>{' '}
      <span className="hero-light">
        <Letters text="the light goes." />
      </span>
    </Line>
  )
}

/** 2. The cup under the lamp: the lamp warms, the cup settles on its saucer, the night stretches out. */
function CupLine() {
  return (
    <Line id="cup">
      <span className="cup-lamp">One lamp,</span>{' '}
      <span className="cup-cup">
        one cup,
        <i className="cup-saucer" />
      </span>{' '}
      <span className="line-and">and</span>{' '}
      <span className="cup-night">
        <Letters text="the whole night" />
      </span>{' '}
      <span className="cup-night">
        <Letters text="ahead of it." />
      </span>
    </Line>
  )
}

/** 3. The pour: the words fall from high, and blooms opens out from its centre through the crema. */
function PourLine() {
  return (
    <Line id="dusk">
      <span className="pour-fall">
        <Words text="The milk goes in" />{' '}
        <span className="pour-high">
          <Words text="from high," from={4} />
        </span>
      </span>{' '}
      <span className="line-and">and</span>{' '}
      <span className="pour-bloom pour-blooms">
        <Letters text="blooms" />
      </span>{' '}
      <span className="pour-bloom">
        <Letters text="up through the crema." />
      </span>
    </Line>
  )
}

const LEAVES = ['One pour,', 'one leaf', 'at a time,', 'for whoever', 'is still here']

/** A leaf's row, and the side it sways in from: left, then right, and so on. */
const leaf = (row: number): Vars => ({ '--row': row, '--side': row % 2 ? 1 : -1 })

/** 4. The rosetta: one leaf at a time, each swaying in from alternate sides, then the cut through it. */
function RosettaLine() {
  return (
    <Line id="window">
      {LEAVES.map((text, row) => (
        <Fragment key={row}>
          <span className="rosetta-leaf" style={leaf(row)}>
            {text}
          </span>{' '}
        </Fragment>
      ))}
      <span className="rosetta-leaf" style={leaf(LEAVES.length)}>
        at <em>two.</em>
      </span>
      <i className="rosetta-cut" />
    </Line>
  )
}

/** 5. The last cup: the café goes out a word at a time, and the last cup drifts in, unhurried. */
function LastCupLine() {
  return (
    <Line id="last-cup">
      <span className="last-close">
        <Words text="We close at three." />
      </span>{' '}
      <span className="last-calm">
        <Letters text="The last cup is" />
      </span>{' '}
      <span className="last-calm last-rushed">
        <Letters text="never rushed." />
      </span>
    </Line>
  )
}

const LINES: Record<string, () => ReactNode> = {
  cup: CupLine,
  dusk: PourLine,
  window: RosettaLine,
  'last-cup': LastCupLine,
}

/** The drawn line for one of chapters 2 to 5. */
export function ChapterLine({ id }: { id: string }) {
  const Drawn = LINES[id]
  return Drawn ? <Drawn /> : <span>{lineOf(id)}</span>
}
