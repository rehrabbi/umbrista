import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { PICKUP_LEAD_MINUTES, checkPickup, pickupSlots } from '../../shared/booking'
import { addNights, cafeNight, clockTime, openingWindow } from '../../shared/hours'
import { formatTotal } from '../../shared/money'
import { OrderInput, fieldErrors } from '../../shared/schemas'
import { useSend } from '../api/useSend'
import { useCart } from '../cart/CartProvider'
import { cartTotal, type CartLine } from '../cart/cartStore'
import { useNow } from '../time/useNow'
import { Button } from '../ui/Button'
import { Code, Confirmation } from '../ui/Confirmation'
import { Field } from '../ui/Field'
import { PageHeading } from '../ui/PageHeading'
import { SelectField } from '../ui/SelectField'
import { focusFirstError, without } from './forms'
import { LateScatter } from '../app/late'
import { GhostWord } from '../ui/scene/GhostWord'
import type { Bean } from '../ui/scene/Scatter'
import './Forms.css'

/** Beans behind the form, clear of the fields' middle. */
const BEANS: readonly Bean[] = [
  [-38, 4, 1.3, 200, 2.6],
  [-24, 30, 0.7, -140, 1.5],
  [-42, 58, 1.5, 160, 2.8],
  [112, 72, 0.8, -100, 1.6],
  [-30, 86, 1.1, 240, 2.2],
]

interface Placed {
  code: string
  pickupAt: string
  total: number
}

/** A cart line as the order names it: a menu item's id, or a brewed drink's choice. Never a price. */
function orderLine(line: CartLine) {
  if (line.itemId === 'custom' && line.options) return { kind: 'custom' as const, brew: line.options, qty: line.qty }
  return { kind: 'item' as const, id: line.itemId, qty: line.qty }
}

/**
 * Order ahead: what is in the cart (from the menu and Brew-your-own), a pickup time tonight while
 * the café is open, a name and a phone number. The server prices the order again and its total is
 * the one confirmed. The cart is emptied only once the order is placed (a 201): any failure keeps
 * the cart and the form.
 */
export default function Order() {
  const now = useNow()
  const { lines, dispatch } = useCart()
  const [form, setForm] = useState({ pickup: '', name: '', phone: '' })
  const { send, sending, fields, setFields, changed } = useSend<Placed>('/api/orders')
  const [placed, setPlaced] = useState<Placed | null>(null)

  const times = pickupSlots(now)

  // A chosen time that is no longer offered (the clock moved on) is cleared, not sent unseen. Set
  // while rendering, as React advises for state that follows other state; choosing another time
  // gives the request a new key.
  if (form.pickup !== '' && !times.includes(form.pickup)) setForm((current) => ({ ...current, pickup: '' }))

  const set = (field: keyof typeof form) => (value: string) => {
    setForm((current) => ({ ...current, [field]: value }))
    setFields((current) => without(current, field))
    changed()
  }

  const remove = (line: CartLine) => {
    dispatch({ type: 'remove', id: line.id })
    setFields((current) => without(current, 'lines'))
    changed()
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // The order's list stands outside the form, so the whole page is searched for what to fix.
    const element = event.currentTarget.closest<HTMLElement>('.form-page') ?? event.currentTarget
    const parsed = OrderInput.safeParse({ ...form, lines: lines.map(orderLine) })
    if (!parsed.success) {
      setFields(fieldErrors(parsed.error))
      return focusFirstError(element)
    }
    const rules = checkPickup(parsed.data.pickup, new Date())
    if (!rules.ok) {
      setFields(rules.fields)
      return focusFirstError(element)
    }
    const reply = await send(parsed.data)
    if (!reply) return focusFirstError(element)
    setPlaced(reply)
    dispatch({ type: 'clear' })
  }

  if (placed) {
    return (
      <div className="page form-page">
        <GhostWord word="It’s in" />
        <PageHeading>Order ahead</PageHeading>
        <Confirmation title="Your order is in">
          <p>
            Your code is <Code>{placed.code}</Code>
          </p>
          <p>
            Pick it up at {clockTime(new Date(placed.pickupAt))} café time and show the code at the counter. The total is{' '}
            {formatTotal(placed.total)}.
          </p>
        </Confirmation>
      </div>
    )
  }

  if (lines.length === 0) {
    return (
      <div className="page form-page">
        <GhostWord word="Empty" />
        <PageHeading>Order ahead</PageHeading>
        <p className="page-lede">
          Your order is empty. Choose something from <Link to="/menu">the menu</Link>, or <Link to="/brew">brew your own</Link>.
        </p>
      </div>
    )
  }

  const reopens = openingWindow(addNights(cafeNight(now), 1)).opens

  return (
    <div className="page form-page">
      <GhostWord word="Pick up" />
      <LateScatter beans={BEANS} />
      <PageHeading>Order ahead</PageHeading>
      <p className="page-lede">
        Order now and pick it up tonight. Every time here is café time, Calvessa’s clock; give the bar at least{' '}
        {PICKUP_LEAD_MINUTES} minutes.
      </p>

      <section aria-labelledby="order-lines-heading" className="form">
        <h2 id="order-lines-heading" tabIndex={-1}>
          Your order
        </h2>
        <ul
          id="order-lines"
          className="order-lines"
          aria-labelledby="order-lines-heading"
          aria-invalid={fields.lines ? true : undefined}
          aria-describedby={fields.lines ? 'order-lines-error' : undefined}
        >
          {lines.map((line) => (
            <li key={line.id} className="order-line">
              <span>
                <span className="order-line-name">{line.name}</span> × {line.qty}
              </span>
              <span>{formatTotal(line.unitPrice * line.qty)}</span>
              <Button variant="secondary" onClick={() => remove(line)} aria-label={`Remove ${line.name}`}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
        <p className="order-total">Total: {formatTotal(cartTotal(lines))}</p>
        <p className="form-note">The bar prices the order again when it is placed; the confirmation shows its total.</p>
        {fields.lines ? (
          <p className="field-error" id="order-lines-error">
            {fields.lines}
          </p>
        ) : null}
        <p className="form-note">
          Add more from <Link to="/menu">the menu</Link> or <Link to="/brew">brew your own</Link>.
        </p>
      </section>

      {times.length === 0 ? (
        <p className="page-lede">
          Ordering ahead has closed for tonight. It opens again at {clockTime(reopens)} café time, and your order will wait in
          this tab until then.
        </p>
      ) : (
        <form className="form" noValidate onSubmit={submit}>
          <SelectField
            label="Pickup time, tonight"
            hint="We close at 03:00."
            value={form.pickup}
            onChange={(event) => set('pickup')(event.target.value)}
            placeholder="Choose a time"
            options={times.map((time) => ({ value: time, label: time }))}
            error={fields.pickup}
          />
          <Field label="Name" autoComplete="name" value={form.name} onChange={(event) => set('name')(event.target.value)} error={fields.name} />
          <Field
            label="Phone number"
            type="tel"
            autoComplete="tel"
            hint="Only to reach you about this order."
            value={form.phone}
            onChange={(event) => set('phone')(event.target.value)}
            error={fields.phone}
          />
          <div className="form-actions">
            <Button type="submit" loading={sending}>
              Place the order
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}
