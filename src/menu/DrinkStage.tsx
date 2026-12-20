import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type RefObject } from 'react'
import { DRINKS, type MenuItem } from '../../shared/menu'
import { formatPrice } from '../../shared/money'
import { useAddToOrder } from '../cart/CartProvider'
import { useMaxWidth, usePrefersReducedMotion } from '../media/usePrefersReducedMotion'
import { KineticTitle } from '../pages/landing/KineticTitle'
import { useScenesMayStart } from '../scene/gate'
import { FrameSequence, PHONE_MAX_PX } from '../sequence/FrameSequence'
import { SEQUENCES, type SequenceId } from '../sequence/manifest'
import { frameUrl } from '../sequence/plan'
import { useTurn, type Turn } from '../sequence/useTurn'
import { Button } from '../ui/Button'
import { drinkProgress, useDrinkNear } from './barProgress'
import { DRINK_TONES, recipeFigures } from './rooms'
import { drinkAlt } from './stills'
import './DrinkStage.css'

/** Has the element come on screen yet? Once true it stays true. True without IntersectionObserver. */
function useArrived(ref: RefObject<Element | null>): boolean {
  const [arrived, setArrived] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const element = ref.current
    if (arrived || !element) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setArrived(true)
        observer.disconnect()
      },
      { rootMargin: '0px 0px -25% 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, arrived])
  return arrived
}

/**
 * Does focus sit anywhere in the element? Kept while focus moves within it, and while the window
 * itself is away (focus comes back to the same place); lost when focus moves anywhere else.
 */
function useHoldsFocus(): [boolean, { onFocus: () => void; onBlur: (event: FocusEvent<HTMLElement>) => void }] {
  const [holds, setHolds] = useState(false)
  const handlers = useMemo(
    () => ({
      onFocus: () => setHolds(true),
      onBlur: (event: FocusEvent<HTMLElement>) => {
        const next = event.relatedTarget
        if (next instanceof Node && event.currentTarget.contains(next)) return
        if (next === null && !document.hasFocus()) return
        setHolds(false)
      },
    }),
    [],
  )
  return [holds, handlers]
}

/**
 * A turn read the other way round. The drinks' clips turn them to the left as they play, so what
 * the visitor turns to the right (a button, an arrow key, a drag) plays the clip backwards, as
 * scrolling down does (drinkProgress in ./barProgress).
 */
function reversed(turn: Turn): Turn {
  const offset = turn.offset
  return {
    ...turn,
    // `0 -` rather than `-`: an unturned drink is 0, never −0.
    offset: { get: () => 0 - offset.get(), subscribe: (listener) => offset.subscribe(listener) },
  }
}

interface DrinkTurnProps {
  item: MenuItem
  sequence: SequenceId
  index: number
  /** The visitor's own turn, kept by the drink's section so it outlasts this player. */
  turn: Turn
}

/**
 * The drink's turn, played by its section's scroll and by hand: drag, the arrow keys, or its
 * "Turn left" and "Turn right" buttons. Mounted only while the drink is on screen or next to it, so
 * only those load frames; unmounting lets its frames go.
 */
function DrinkTurn({ item, sequence, index, turn }: DrinkTurnProps) {
  const { frames } = SEQUENCES[sequence]
  const progress = useMemo(() => drinkProgress(index, frames), [index, frames])
  return (
    <FrameSequence
      id={sequence}
      progress={progress}
      alt={drinkAlt(item)}
      turn={turn}
      turnLabels={{
        left: `Turn ${item.name} left`,
        right: `Turn ${item.name} right`,
        surface: `${item.name}: use the left and right arrow keys to turn`,
      }}
      loading="lazy"
      className="drink-sequence"
    />
  )
}

/** The first frame of the drink's turn, alone: its place while it is far from the screen. */
function DrinkStill({ item, sequence }: { item: MenuItem; sequence: SequenceId }) {
  const phone = useMaxWidth(PHONE_MAX_PX + 1)
  const tier = phone ? 'm' : 'd'
  const { tiers, aspect } = SEQUENCES[sequence]
  const width = tiers[tier]
  return (
    <img
      className="drink-still"
      src={frameUrl(sequence, tier, 0)}
      alt={drinkAlt(item)}
      width={width}
      height={Math.round((width * aspect[1]) / aspect[0])}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  )
}

export interface DrinkStageProps {
  item: MenuItem
  /** Its place in the bar, from 0. The bar's scroll progress counts in the same places. */
  index: number
}

/**
 * One drink's screen in the bar: its name and price in kinetic type (rising into place as the
 * section arrives), its notes, "Add to order", and the drink itself, turning once round as its
 * section crosses the screen. Nothing of the drink loads with the page: after the visitor's intent,
 * the drink on screen and its neighbours play their turns (with buttons to turn them by hand), and
 * every other drink shows its turn's first frame, the approved still. Under reduced motion every
 * drink is that still, stepped round only by its buttons. Everything that matters is text.
 *
 * Each drink has its own room (the owner's word, 2026-12-20): its name laid huge behind it, its
 * number in outline, the page around it taking on the drink's night tone as the visitor reaches it
 * (rooms.ts), and a card with the three numbers of its coffee: grams in, for how long, how hot.
 */
export function DrinkStage({ item, index }: DrinkStageProps) {
  const reduced = usePrefersReducedMotion()
  const mayLoad = useScenesMayStart()
  const near = useDrinkNear(index, DRINKS.length, !reduced)
  const addToOrder = useAddToOrder()
  const ref = useRef<HTMLElement>(null)
  const arrived = useArrived(ref)
  const headingId = useId()
  const sequence = item.sequence
  const entry = sequence === undefined ? undefined : SEQUENCES[sequence]
  // Held here, where it is never unmounted, so a drink turned by hand is still turned when the
  // visitor comes back to it after its player has gone.
  const forwards = useTurn({ count: entry?.frames ?? 1, loop: entry?.loop ?? true })
  const turn = useMemo(() => reversed(forwards), [forwards])
  const rise = !reduced && arrived
  const [holdsFocus, focusHandlers] = useHoldsFocus()
  // Under reduced motion the player is only the still and its buttons: every drink has one. A drink
  // the visitor's focus is in keeps its player, so scrolling away never drops focus to the page.
  const playing = reduced || near || holdsFocus

  return (
    <section
      ref={ref}
      id={`drink-${item.id}`}
      data-drink={index}
      data-arrived={arrived ? '' : undefined}
      aria-labelledby={headingId}
      className="drink"
      style={roomStyle(item)}
      {...focusHandlers}
    >
      <div className="drink-room" aria-hidden="true" />
      <div className="drink-media">
        <span className="drink-room-name" aria-hidden="true">
          {item.name}
        </span>
        {sequence &&
          mayLoad &&
          (playing ? (
            <DrinkTurn item={item} sequence={sequence} index={index} turn={turn} />
          ) : (
            <DrinkStill item={item} sequence={sequence} />
          ))}
      </div>
      <div className="drink-copy">
        <p className="drink-number" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </p>
        <h3 id={headingId} tabIndex={-1} className="drink-name">
          <KineticTitle text={item.name} rise={rise} />
        </h3>
        <p className="drink-notes">{item.notes}</p>
        {item.recipe && (
          <dl className="drink-recipe">
            {recipeFigures(item.recipe).map((figure) => (
              <div key={figure.label} className="drink-figure">
                <dt>{figure.label}</dt>
                <dd>
                  {figure.value}
                  <span className="drink-figure-unit"> {figure.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <p className="drink-price">
          <KineticTitle text={formatPrice(item.price)} rise={rise} />
        </p>
        <div className="drink-actions">
          <Button onClick={() => addToOrder(item)}>
            Add to order<span className="visually-hidden">: {item.name}</span>
          </Button>
        </div>
      </div>
    </section>
  )
}

/** A drink's room: its night tone, and the length of its name's longest word (the name is sized by it). */
function roomStyle(item: MenuItem): CSSProperties {
  const longest = Math.max(...item.name.split(' ').map((word) => word.length))
  return { '--tone': DRINK_TONES[item.id], '--letters': longest } as CSSProperties
}
