import type { CSSProperties } from 'react'
import { Picture } from '../../media/Picture'
import type { StillName } from '../../media/manifest'
import { useScenesMayStart } from '../../scene/gate'
import './JourneyProps.css'

type Vars = CSSProperties & Record<`--${string}`, string | number>

/** A photograph laid beside the cup: a round crema or plate seen from above, or a print. */
interface Card {
  name: StillName
  shape: 'round' | 'print'
  /** Where it lies and how it drifts (JourneyProps.css). */
  place: string
}

/** A coffee bean: where it lies (% of the chapter), how deep (parallax), how it turns, how big (rem). */
type Bean = readonly [x: number, y: number, depth: number, spin: number, size: number]

interface Scene {
  cards: readonly Card[]
  beans: readonly Bean[]
  /** Where the lens flare crosses the chapter, from its top (%). */
  flare: number
}

/** The chapter the film closes on: letterbox bars come in, with a closing line in the lower one. */
const LAST = 'last-cup'

/*
 * What drifts past each chapter (owner's word, 2026-12-12: more should happen than the lines). Each
 * scene keeps clear of its headline: the cup chapter and the rosetta have theirs low and left, the
 * pour and the last cup low and right (cupPose.ts).
 */
const SCENES: Record<string, Scene> = {
  cup: {
    cards: [{ name: 'crema-macro', shape: 'round', place: 'prop-cup-crema' }],
    flare: 38,
    beans: [
      [40, 8, 1.3, 160, 2.4],
      [66, 2, 1.8, -260, 2.9],
      [52, 34, 0.6, -110, 1.6],
      [93, 12, 1.6, 220, 2.9],
      [26, 6, 0.9, -80, 1.8],
    ],
  },
  dusk: {
    cards: [{ name: 'street-dusk', shape: 'print', place: 'prop-dusk-street' }],
    flare: 62,
    beans: [
      [6, 10, 1.4, -200, 2.7],
      [30, 2, 1.9, 280, 3],
      [50, 6, 0.7, 120, 1.8],
      [46, 42, 1.1, -140, 2.1],
      [60, 22, 0.5, 90, 1.4],
    ],
  },
  window: {
    cards: [{ name: 'rain-window', shape: 'print', place: 'prop-window-rain' }],
    flare: 30,
    beans: [
      [56, 2, 1.2, 180, 2.2],
      [44, 30, 1.8, -300, 2.8],
      [58, 10, 0.6, -100, 1.6],
      [94, 30, 1.5, -240, 2.7],
      [70, 4, 0.9, 130, 1.9],
    ],
  },
  'last-cup': {
    cards: [
      { name: 'snack-burnt-custard-tart', shape: 'round', place: 'prop-last-tart' },
      { name: 'snack-dark-chocolate-sea-salt', shape: 'round', place: 'prop-last-chocolate' },
      { name: 'snack-olive-oil-orange-cake', shape: 'round', place: 'prop-last-cake' },
    ],
    flare: 55,
    beans: [
      [8, 6, 1.5, 210, 2.6],
      [46, 12, 0.8, -130, 1.8],
      [36, 40, 1.2, 160, 2.1],
    ],
  },
}

function BeanShape({ bean: [x, y, depth, spin, size] }: { bean: Bean }) {
  const style: Vars = { '--x': `${x}%`, '--y': `${y}%`, '--depth': depth, '--spin': `${spin}deg`, '--size': `${size}rem` }
  return (
    <svg className={depth < 1 ? 'prop-bean bean-far' : 'prop-bean'} viewBox="0 0 20 28" style={style}>
      <ellipse cx="10" cy="14" rx="9" ry="13" className="bean-body" />
      <ellipse cx="7" cy="10" rx="3" ry="5.5" className="bean-shine" />
      <path d="M10 2 C 5.5 9, 14.5 19, 10 26" className="bean-crease" />
    </svg>
  )
}

/**
 * The props that drift past one chapter of the journey while the hero plays: a photograph or
 * three, and a few coffee beans, each at its own depth, so they slide past at different speeds as
 * the chapter crosses the screen (--pass, lineProgress.ts). They are decoration, hidden from
 * assistive technology; the photographs are asked for only after the visitor's intent
 * (src/scene/gate.ts), into boxes whose size is set from the start, so nothing shifts.
 */
export function JourneyProps({ chapter }: { chapter: string }) {
  const mayLoad = useScenesMayStart()
  const scene = SCENES[chapter]
  if (!scene) return null
  return (
    <div className="journey-props" aria-hidden="true">
      {scene.cards.map((card) => (
        <div key={card.name} className={`prop-card prop-${card.shape} ${card.place}`}>
          {mayLoad && <Picture name={card.name} alt="" sizes="(min-width: 60rem) 20vw, 40vw" className="prop-photo" />}
        </div>
      ))}
      {scene.beans.map((bean, index) => (
        <BeanShape key={index} bean={bean} />
      ))}
      <span className="prop-flare" style={{ '--flare-y': `${scene.flare}%` } as CSSProperties} />
      {chapter === LAST && (
        <>
          <span className="letterbox letterbox-top" />
          <span className="letterbox letterbox-bottom">
            <span className="letterbox-line">Umbrista · a night in Calvessa</span>
          </span>
        </>
      )}
    </div>
  )
}
