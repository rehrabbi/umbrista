import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { LateScatter } from '../app/late'
import {
  BEANS,
  DEFAULT_BREW,
  METHODS,
  MILKS,
  ROASTS,
  brewLook,
  brewName,
  brewPrice,
  type BrewChoice,
  type BrewOption,
} from '../../shared/brew'
import { formatPrice, formatTotal } from '../../shared/money'
import { useCart } from '../cart/CartProvider'
import { MAX_BREW_NAME, cartCount, cartTotal } from '../cart/cartStore'
import { usePrefersReducedMotion } from '../media/usePrefersReducedMotion'
import { sequenceForMilk, type CupSequence } from '../scene/cup/brewSurface'
import { useScenesMayStart } from '../scene/gate'
import { FrameSequence } from '../sequence/FrameSequence'
import { SEQUENCES } from '../sequence/manifest'
import { createStore, mapStore, type ReadonlyStore } from '../sequence/store'
import { useTurn, type Turn } from '../sequence/useTurn'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { BrewArt } from '../ui/heading-art/BrewArt'
import { PageHeading } from '../ui/PageHeading'
import { GhostWord } from '../ui/scene/GhostWord'
import type { Bean } from '../ui/scene/Scatter'
import { toast } from '../ui/toast-store'
import './Brew.css'

type Part = 'beans' | 'roast' | 'method' | 'milk'

const CREMA_WORDS: Record<BrewChoice['roast'], string> = { light: 'pale golden', medium: 'hazel', dark: 'deep brown' }

/** How full the cup is, in words. */
function depthWords(fill: number): string {
  if (fill < 0.05) return 'a cup a few sips deep'
  if (fill < 0.2) return 'a short cup'
  if (fill < 0.6) return 'half a cup'
  return 'a full cup'
}

/**
 * The cup in words, for everyone: the whole drink, of which the picture shows only the milk. The
 * choice carries no name (the page keeps the visitor's name apart), so typing one says nothing.
 */
function describeCup(choice: BrewChoice): string {
  const look = brewLook(choice)
  const roast = ROASTS.find((option) => option.id === choice.roast)!
  const milk = MILKS.find((option) => option.id === choice.milk)!
  const crema = `${CREMA_WORDS[choice.roast]} crema`
  const depth = depthWords(look.fill)
  const surface =
    look.foam <= 0
      ? `${depth} under a ${crema}`
      : look.foam < 0.75
        ? `${depth}, a spot of milk foam blooming through a ${crema}`
        : `${depth}, a rosetta of ${milk.phrase} on top`
  return `${brewName(choice)}, ${roast.label.toLowerCase()} roast: ${surface}.`
}

interface ChoiceGroupProps {
  legend: string
  part: Part
  options: readonly BrewOption[]
  value: string
  onChange: (part: Part, value: string) => void
}

/**
 * One choice: a fieldset of radios, each option's note, and what it adds to the price over the
 * group's cheapest option (none for the cheapest), tied to it as its description.
 */
function ChoiceGroup({ legend, part, options, value, onChange }: ChoiceGroupProps) {
  const id = useId()
  const base = Math.min(...options.map((option) => option.price))
  return (
    <fieldset className="brew-group">
      <legend className="brew-legend">{legend}</legend>
      <div className="brew-options">
        {options.map((option) => {
          const optionId = `${id}-${option.id}`
          const surcharge = option.price - base
          const describedBy = surcharge > 0 ? `${optionId}-note ${optionId}-surcharge` : `${optionId}-note`
          return (
            <div key={option.id} className="brew-option">
              <input
                type="radio"
                id={optionId}
                name={`${id}-${part}`}
                value={option.id}
                checked={value === option.id}
                onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(part, event.target.value)}
                aria-describedby={describedBy}
                className="brew-radio"
              />
              <label htmlFor={optionId} className="brew-option-label">
                {option.label}
              </label>
              {surcharge > 0 && (
                <span id={`${optionId}-surcharge`} className="brew-surcharge">
                  +{formatPrice(surcharge)}
                </span>
              )}
              <p id={`${optionId}-note`} className="brew-option-note">
                {option.note}
              </p>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

/** How long the old cup takes to fade into the new one when the milk changes (Brew.css says the same). */
export const CROSSFADE_MS = 400
/** How long the old cup waits for the new one's first frame before fading anyway, onto its still. */
export const DRAWN_WAIT_MS = 1000

/** The cups, in the order their layers sit in the page: a fading cup's place never moves. */
const CUPS: readonly CupSequence[] = ['cup-crema', 'cup-bloom', 'cup-rosetta']

const CUP_ALT: Readonly<Record<CupSequence, string>> = {
  'cup-crema': 'Your cup: an espresso under its crema, in a white cup on its saucer.',
  'cup-bloom': 'Your cup: a spot of milk foam blooming through the crema, in a white cup on its saucer.',
  'cup-rosetta': 'Your cup: a rosetta of milk poured on the coffee, in a white cup on its saucer.',
}

const TURN_LABELS = {
  left: 'Turn your cup left',
  right: 'Turn your cup right',
  surface: 'Your cup: use the left and right arrow keys to turn',
}

/** Brew has no scroll: the cup rests at frame 0, its front, and only the visitor's turn moves it. */
const AT_REST: ReadonlyStore<number> = createStore(0)

/**
 * The visitor's cup, turning by hand: drag, the arrow keys or the two buttons. Its sequence follows
 * the milk alone. A new milk brings the new cup in under the old one at the same angle (the turn is
 * held here, shared by both), and once the new cup has drawn its frame the old one fades away over
 * CROSSFADE_MS and goes, its frames with it; never more than two cups at once. Under reduced motion
 * the cup is its still, stepped by the buttons, and a new milk swaps it at once.
 */
function CupTurn({ milk }: { milk: string }) {
  const reduced = usePrefersReducedMotion()
  const mayStart = useScenesMayStart()
  const current = sequenceForMilk(milk)
  const [shown, setShown] = useState(current)
  const [leaving, setLeaving] = useState<CupSequence | null>(null)
  const [fading, setFading] = useState(false)
  // A new milk. What leaves is the cup the visitor sees. While the old cup still waits on top, that
  // is the old cup: it stays, and only the undrawn new one is replaced. Once the fade has begun, the
  // new cup has drawn, and it leaves instead (the older one goes at once). Picking the leaving cup
  // again cancels the change: the other one goes and the leaving one stays. Never more than two.
  if (shown !== current) {
    setShown(current)
    setLeaving(reduced || leaving === current ? null : leaving && !fading ? leaving : shown)
    setFading(false)
  }

  const { frames, loop } = SEQUENCES['cup-crema']
  const forwards = useTurn({ count: frames, loop })
  // The clips turn the cup to the left as they play, so turning it right plays them backwards, as
  // on the menu (src/menu/DrinkStage.tsx). `0 -` rather than `-`: an unturned cup is 0, never −0.
  const turn = useMemo<Turn>(() => ({ ...forwards, offset: mapStore(forwards.offset, (value) => 0 - value) }), [forwards])

  const stage = useRef<HTMLDivElement>(null)

  // The old cup waits on top until the new one has drawn, so the angle never jumps to the front.
  useEffect(() => {
    if (!leaving || fading) return
    const figure = stage.current?.querySelector<HTMLElement>(`[data-cup="${current}"] figure`)
    const drawn = () => figure?.dataset.live === 'ready'
    // Before the visitor's intent no frame loads: the new cup is its still, and that is ready now.
    if (!mayStart || !figure || drawn()) {
      setFading(true)
      return
    }
    const observer = new MutationObserver(() => {
      if (drawn()) setFading(true)
    })
    observer.observe(figure, { attributes: true, attributeFilter: ['data-live'] })
    const timer = setTimeout(() => setFading(true), DRAWN_WAIT_MS)
    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [current, leaving, fading, mayStart])

  useEffect(() => {
    if (!fading) return
    const timer = setTimeout(() => {
      setLeaving(null)
      setFading(false)
    }, CROSSFADE_MS)
    return () => clearTimeout(timer)
  }, [fading])

  return (
    <div ref={stage} className="brew-stage">
      {CUPS.filter((id) => id === current || id === leaving).map((id) => {
        const old = id !== current
        return (
          <div
            // Under reduced motion there is one cup and no fade: one layer, its still's source swapped
            // in place, so the old still shows until the new one has loaded.
            key={reduced ? 'still' : id}
            className="brew-layer"
            data-cup={id}
            data-leaving={old ? '' : undefined}
            data-fading={old && fading ? '' : undefined}
            // The leaving cup is only a picture fading out: out of the keyboard's and the reader's way.
            inert={old}
            aria-hidden={old ? true : undefined}
          >
            <FrameSequence id={id} progress={AT_REST} alt={CUP_ALT[id]} turn={turn} turnLabels={TURN_LABELS} />
          </div>
        )
      })}
    </div>
  )
}

/** What the order holds so far, with the way to it. Not a live region: adding says so in a toast. */
function OrderNote() {
  const { lines } = useCart()
  const count = cartCount(lines)
  if (count === 0) return null
  return (
    <p className="brew-order">
      Your order: {count} {count === 1 ? 'item' : 'items'}, {formatTotal(cartTotal(lines))}.{' '}
      <Link to="/order">See your order</Link>
    </p>
  )
}

/** Beans around the cup's side of the page. */
const SCATTER: readonly Bean[] = [
  [92, 6, 1.4, 200, 2.6],
  [56, 18, 0.7, -140, 1.5],
  [94, 48, 1.2, 160, 2.3],
  [60, 70, 1.5, -220, 2.8],
  [88, 88, 0.8, 100, 1.6],
]

/**
 * Brew-your-own: a plain form (the beans, the roast, how it is pulled, the milk and, if the visitor
 * likes, a name) beside the cup, which shows the chosen milk and turns by hand. A live region says
 * what the cup holds and what it costs, so nothing depends on the picture, whose frames load only on
 * the visitor's first intent, over the cup's still. "Add to order" puts the drink in the cart as a
 * line of its own.
 */
export default function Brew() {
  const { dispatch } = useCart()
  const [choice, setChoice] = useState<BrewChoice>(DEFAULT_BREW)
  const [name, setName] = useState('')

  const choose = (part: Part, value: string) => setChoice((current) => ({ ...current, [part]: value }))

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const given = name.trim().slice(0, MAX_BREW_NAME)
    const drink: BrewChoice = given ? { ...choice, name: given } : { ...choice }
    const title = brewName(drink)
    dispatch({
      type: 'add',
      line: {
        id: ['custom', drink.beans, drink.roast, drink.method, drink.milk, given].join(':'),
        itemId: 'custom',
        name: title,
        options: drink,
        unitPrice: brewPrice(drink),
      },
    })
    toast(`${title} is in your order.`, { kind: 'success' })
  }

  return (
    <div className="page brew-page">
      <LateScatter beans={SCATTER} />
      <header className="brew-intro">
        <PageHeading art={<BrewArt />}>Brew your own</PageHeading>
        <p className="page-lede">Choose the beans, the roast, the pull and the milk, and name it if you like. The cup follows each choice.</p>
        <p className="brew-key">Prices in crowns, the money of Calvessa. Nothing here is for sale.</p>
      </header>

      <div className="brew-layout">
        <div className="brew-cup">
          <GhostWord word={METHODS.find((method) => method.id === choice.method)?.label ?? ''} place="behind" />
          <CupTurn milk={choice.milk} />
        </div>

        <form aria-label="Brew your own drink" className="brew-form" onSubmit={add}>
          <ChoiceGroup legend="Beans" part="beans" options={BEANS} value={choice.beans} onChange={choose} />
          <ChoiceGroup legend="Roast" part="roast" options={ROASTS} value={choice.roast} onChange={choose} />
          <ChoiceGroup legend="Method" part="method" options={METHODS} value={choice.method} onChange={choose} />
          <ChoiceGroup legend="Milk" part="milk" options={MILKS} value={choice.milk} onChange={choose} />
          <Field
            label="Name the drink (optional)"
            hint={`Up to ${MAX_BREW_NAME} characters. Left empty, it is called ${brewName(choice)}.`}
            maxLength={MAX_BREW_NAME}
            autoComplete="off"
            value={name}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setName(event.target.value)}
          />
          <div className="brew-summary">
            {/* The cup and its price, said together, once for each change. */}
            <div aria-live="polite" aria-atomic="true" className="brew-live">
              <p className="brew-description">{describeCup(choice)}</p>
              <p className="brew-price">{formatTotal(brewPrice(choice))}</p>
            </div>
            <Button type="submit">Add to order</Button>
            <OrderNote />
          </div>
        </form>
      </div>
    </div>
  )
}
