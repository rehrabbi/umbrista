import { checkPickup } from '../shared/booking.js'
import { OrderInput } from '../shared/schemas.js'
import { action, type ActionDeps } from '../server/action.js'
import { insertOrder, priceOrder, type NewOrder } from '../server/repo/orders.js'

/**
 * POST /api/orders: an order for pickup tonight, priced by the server from the menu and the bar's
 * options. 201 `{ code, pickupAt, total }` (total in hundredths of a crown). At most 10 a visitor
 * an hour.
 */
export function orders(deps?: ActionDeps) {
  return action<OrderInput, NewOrder>(
    {
      scope: 'orders',
      perHour: 10,
      schema: OrderInput,
      check(input, now) {
        const pickup = checkPickup(input.pickup, now)
        if (!pickup.ok) return pickup
        let priced: ReturnType<typeof priceOrder>
        try {
          priced = priceOrder(input.lines)
        } catch {
          // The schema already holds lines to the menu and the bar's options; this is a second lock.
          return { ok: false, fields: { lines: 'That is not on the menu.' } }
        }
        return {
          ok: true,
          value: { night: pickup.night, pickupAt: pickup.pickupAt, name: input.name, phone: input.phone, ...priced },
        }
      },
      async create(client, order) {
        const code = await insertOrder(client, order)
        return { code, pickupAt: order.pickupAt.toISOString(), total: order.total }
      },
    },
    deps,
  )
}

export default orders()
