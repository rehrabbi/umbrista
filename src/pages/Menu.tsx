import { useCallback, useEffect, useId, useRef, type RefObject } from 'react'
import { Link } from 'react-router'
import { LateScatter } from '../app/late'
import { DRINKS, MENU, type MenuItem } from '../../shared/menu'
import { formatPrice, formatTotal } from '../../shared/money'
import { useAddToOrder, useCart } from '../cart/CartProvider'
import { cartCount, cartTotal } from '../cart/cartStore'
import { Picture } from '../media/Picture'
import { usePrefersReducedMotion } from '../media/usePrefersReducedMotion'
import { followBar } from '../menu/barProgress'
import { DrinkStage } from '../menu/DrinkStage'
import { MenuCounter } from '../menu/MenuCounter'
import { stillOf } from '../menu/stills'
import { useScenesMayStart } from '../scene/gate'
import { smoothScroller } from '../scroll/useSmoothScroll'
import { Button } from '../ui/Button'
import { MenuArt } from '../ui/heading-art/MenuArt'
import { PageHeading } from '../ui/PageHeading'
import type { Bean } from '../ui/scene/Scatter'
import './Menu.css'

const SNACKS = MENU.filter((item) => item.category === 'small-plates')

/** What the order holds so far, with the way to it. Not a live region: adding says so in a toast. */
function OrderNote() {
  const { lines } = useCart()
  const count = cartCount(lines)
  if (count === 0) return <p className="menu-order">Nothing in your order yet.</p>
  return (
    <p className="menu-order">
      Your order: {count} {count === 1 ? 'item' : 'items'}, {formatTotal(cartTotal(lines))}.{' '}
      <Link to="/order">See your order</Link>
    </p>
  )
}

/**
 * A night snack under its lamp (the owner's word, 2026-12-20): a pendant lamp hangs over it from the
 * brass rail, and the photograph (asked for once the visitor shows intent, like every picture below
 * the first screen, in a square box held open so nothing shifts when it arrives) stands on the
 * counter in its light. Pointing at the snack, or reaching it with the keyboard, lifts it and
 * slides out a paper ticket with its price; the price is always there as text on the counter too,
 * with the name, the notes and "Add to order".
 */
function SnackCard({ item, number, mayLoad }: { item: MenuItem; number: number; mayLoad: boolean }) {
  const addToOrder = useAddToOrder()
  const headingId = useId()
  const still = stillOf(item)
  return (
    <li className="snack">
      <article aria-labelledby={headingId} className="snack-card">
        <div className="snack-lamp" aria-hidden="true">
          <span className="snack-shade" />
        </div>
        {still && (
          <div className="snack-plate">
            <div className="snack-photo">
              {mayLoad && (
                <Picture name={still} alt={item.name} sizes="(min-width: 60rem) 22rem, 92vw" className="snack-still" />
              )}
            </div>
            <p className="snack-ticket" aria-hidden="true">
              <span className="snack-ticket-number">No. {String(number).padStart(2, '0')}</span>
              <span className="snack-ticket-price">{formatTotal(item.price)}</span>
            </p>
          </div>
        )}
        <div className="snack-counter">
          <h3 id={headingId} className="snack-name">
            {item.name}
          </h3>
          <p className="snack-notes">{item.notes}</p>
          <p className="snack-price">{formatPrice(item.price)}</p>
          <Button variant="secondary" onClick={() => addToOrder(item)}>
            Add to order<span className="visually-hidden">: {item.name}</span>
          </Button>
        </div>
      </article>
    </li>
  )
}

/**
 * The bar follows the scroll while motion is allowed: the drinks' sections are measured and the
 * progress is written outside React (barProgress), for the drinks' turns. Under reduced motion
 * nothing follows the scroll, and nothing scrubs.
 */
function useBarScroll(reduced: boolean, bar: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = bar.current
    if (reduced || !element) return
    return followBar([...element.querySelectorAll<HTMLElement>('section[data-drink]')])
  }, [reduced, bar])
}

/**
 * The menu: the counter, every drink standing in a row; then the bar, one drink per screen, each
 * turning once round as the visitor scrolls past it; then the night snacks. Every name, note and
 * price is text and every item can be added to the order, whether or not a drink's frames load.
 */
/** Beans around the night snacks. */
const SNACK_BEANS: readonly Bean[] = [
  [4, 6, 1.4, 200, 2.6],
  [90, 2, 0.7, -140, 1.5],
  [94, 44, 1.2, 160, 2.3],
  [2, 70, 1.5, -220, 2.8],
  [80, 92, 0.8, 100, 1.6],
]

export default function Menu() {
  const reduced = usePrefersReducedMotion()
  const mayLoad = useScenesMayStart()
  const bar = useRef<HTMLElement>(null)
  const barTitle = useId()
  const snacksTitle = useId()
  useBarScroll(reduced, bar)

  // From the counter to the drink: scroll its section into place and give its name the focus.
  const goTo = useCallback(
    (id: string) => {
      const section = document.getElementById(`drink-${id}`)
      if (!section) return
      const lenis = smoothScroller()
      // At once, not smoothly: a smooth run down the bar would pass, and load, every drink between.
      if (lenis && !reduced) lenis.scrollTo(section, { immediate: true })
      else section.scrollIntoView?.({ block: 'start' })
      section.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true })
    },
    [reduced],
  )

  return (
    <div className="menu-page">
      <header className="page menu-intro">
        <PageHeading art={<MenuArt coffees={DRINKS.length} snacks={SNACKS.length} />}>Menu</PageHeading>
        <p className="page-lede">Nine coffees for the night, and three small things to eat beside them.</p>
        <p className="menu-key">Prices in crowns, the money of Calvessa. Nothing here is for sale.</p>
        <OrderNote />
      </header>

      <MenuCounter onPick={goTo} />

      <section ref={bar} aria-labelledby={barTitle} className="bar">
        <h2 id={barTitle} className="visually-hidden">
          Coffee
        </h2>
        {DRINKS.map((item, index) => (
          <DrinkStage key={item.id} item={item} index={index} />
        ))}
      </section>

      <section aria-labelledby={snacksTitle} className="snacks">
        <LateScatter beans={SNACK_BEANS} />
        <span className="snacks-word" aria-hidden="true">
          After midnight
        </span>
        <div className="snacks-head">
          <h2 id={snacksTitle} className="snacks-title">
            Night snacks
          </h2>
          <p className="snacks-lede">Something small beside the cup, baked before the lamps come on.</p>
        </div>
        <ul className="snack-list">
          {SNACKS.map((item, index) => (
            <SnackCard key={item.id} item={item} number={index + 1} mayLoad={mayLoad} />
          ))}
        </ul>
        <OrderNote />
      </section>
    </div>
  )
}
