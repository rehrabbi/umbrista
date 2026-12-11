import { brewName, brewPrice, type BrewChoice } from '../../shared/brew.js'
import { MENU } from '../../shared/menu.js'
import type { OrderInput } from '../../shared/schemas.js'
import type { Queryable } from '../ratelimit.js'
import { withNewCode } from './codes.js'

/*
 * Orders for pickup tonight. The server prices every line itself, from the menu (shared/menu.ts)
 * or the bar's options (shared/brew.ts), and stores its own total: a price, total or name from the
 * page is never accepted (the schema has no field for one).
 */

export interface PricedLine {
  /** A menu item's id, or `custom` for a brewed drink. */
  itemId: string
  name: string
  /** A brewed drink's choice; null for a menu item. */
  options: BrewChoice | null
  qty: number
  /** In hundredths of a crown. */
  unitPrice: number
}

/** Prices checked order lines. Throws a RangeError for an item or option the café does not offer. */
export function priceOrder(lines: OrderInput['lines']): { lines: PricedLine[]; total: number } {
  const priced = lines.map((line): PricedLine => {
    if (line.kind === 'item') {
      const item = MENU.find((candidate) => candidate.id === line.id)
      if (!item) throw new RangeError('That is not on the menu.')
      return { itemId: item.id, name: item.name, options: null, qty: line.qty, unitPrice: item.price }
    }
    const { beans, roast, method, milk, name } = line.brew
    const options: BrewChoice = name ? { beans, roast, method, milk, name } : { beans, roast, method, milk }
    return { itemId: 'custom', name: brewName(options), options, qty: line.qty, unitPrice: brewPrice(options) }
  })
  return { lines: priced, total: priced.reduce((sum, line) => sum + line.unitPrice * line.qty, 0) }
}

export interface NewOrder {
  /** The café night (YYYY-MM-DD) the pickup belongs to. */
  night: string
  pickupAt: Date
  name: string
  phone: string
  lines: PricedLine[]
  total: number
}

/** The columns of one order line, in the order the insert lists them. */
const LINE_COLUMNS = 7

/** Stores an order and its lines under a new code, inside the caller's transaction. Returns the code. */
export async function insertOrder(client: Queryable, order: NewOrder): Promise<string> {
  let id = ''
  const code = await withNewCode(client, async (candidate) => {
    const { rows } = await client.query<{ id: string }>(
      `insert into public.orders (code, night, pickup_at, name, phone, total)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [candidate, order.night, order.pickupAt, order.name, order.phone, order.total],
    )
    id = rows[0]?.id ?? ''
  })

  const values = order.lines.flatMap((line, index) => [
    id,
    index + 1,
    line.itemId,
    line.name,
    line.options === null ? null : JSON.stringify(line.options),
    line.qty,
    line.unitPrice,
  ])
  const placeholders = order.lines.map((_, index) => {
    const n = (column: number) => `$${index * LINE_COLUMNS + column}`
    return `(${n(1)}, ${n(2)}, ${n(3)}, ${n(4)}, ${n(5)}::jsonb, ${n(6)}, ${n(7)})`
  })
  await client.query(
    `insert into public.order_lines (order_id, line, item_id, name, options, qty, unit_price)
     values ${placeholders.join(', ')}`,
    values,
  )
  return code
}
