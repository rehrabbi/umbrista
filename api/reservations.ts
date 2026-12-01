import { checkArrival } from '../shared/booking'
import { ReservationInput } from '../shared/schemas'
import { action, type ActionDeps } from '../server/action'
import { insertReservation, type NewReservation } from '../server/repo/reservations'

/**
 * POST /api/reservations: books a table for tonight or a night up to 30 ahead, arriving while the
 * café is open. 201 `{ code }`. At most 5 a visitor an hour.
 */
export function reservations(deps?: ActionDeps) {
  return action<ReservationInput, NewReservation>(
    {
      scope: 'reservations',
      perHour: 5,
      schema: ReservationInput,
      check(input, now) {
        const arrival = checkArrival(input.night, input.time, now)
        if (!arrival.ok) return arrival
        const { night, party, name, phone } = input
        return { ok: true, value: { night, arrivesAt: arrival.arrivesAt, party, name, phone } }
      },
      async create(client, reservation) {
        return { code: await insertReservation(client, reservation) }
      },
    },
    deps,
  )
}

export default reservations()
