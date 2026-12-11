import type { Queryable } from '../ratelimit.js'
import { withNewCode } from './codes.js'

/** A reservation the café's hours have already accepted (shared/booking.ts). */
export interface NewReservation {
  /** The café night, YYYY-MM-DD. */
  night: string
  arrivesAt: Date
  party: number
  name: string
  phone: string
}

/** Stores a reservation under a new code, inside the caller's transaction. Returns the code. */
export async function insertReservation(client: Queryable, reservation: NewReservation): Promise<string> {
  return withNewCode(client, (code) =>
    client.query(
      `insert into public.reservations (code, night, arrives_at, party, name, phone)
       values ($1, $2, $3, $4, $5, $6)`,
      [code, reservation.night, reservation.arrivesAt, reservation.party, reservation.name, reservation.phone],
    ),
  )
}
