import { addNights, cafeNight, cafeTime, clockTime, openingWindow } from './hours.js'

/*
 * When a table can be booked and an order picked up, on the café's own clock (shared/hours.ts).
 * Pure, so the page offers the same times the server accepts, and the server checks them again.
 *
 * A reservation is for tonight or a night up to MAX_NIGHTS_AHEAD ahead, arriving while that night
 * is open and not in the past. A pickup is tonight only, while open, and at least
 * PICKUP_LEAD_MINUTES from now. "Tonight" is the café night, so at 01:30 it is still the night that
 * began the evening before, and 03:10 is after closing.
 */

export const MAX_NIGHTS_AHEAD = 30
/** How long the bar needs to make an order. */
export const PICKUP_LEAD_MINUTES = 10
/** The page offers times this far apart. */
export const SLOT_MINUTES = 15
/** The page's first pickup time is at least this far ahead, so it is still accepted a few minutes later. */
const PICKUP_OFFER_MINUTES = 15

const MINUTE = 60_000

/** Each a fixed sentence for its field, safe to show. */
export const BOOKING_MESSAGES = {
  nightPast: 'Choose tonight or a later night.',
  nightFar: `We take bookings up to ${MAX_NIGHTS_AHEAD} nights ahead. Choose an earlier night.`,
  timeClosed: 'Choose a time while we are open that night: from sunset until 03:00 café time.',
  timePast: 'That time has already gone tonight. Choose a later one.',
  pickupClosed: 'Choose a pickup time tonight, while we are open: from sunset until 03:00 café time.',
  pickupSoon: `Choose a pickup time at least ${PICKUP_LEAD_MINUTES} minutes from now.`,
} as const

export type Refusal = { ok: false; fields: Record<string, string> }

/** The nights a table can be booked for: tonight, then each night up to MAX_NIGHTS_AHEAD ahead. */
export function bookableNights(now: Date): string[] {
  const tonight = cafeNight(now)
  return Array.from({ length: MAX_NIGHTS_AHEAD + 1 }, (_, index) => addNights(tonight, index))
}

/** Checks a reservation's night and arrival time (HH:MM café time) at `now`. */
export function checkArrival(night: string, time: string, now: Date): { ok: true; arrivesAt: Date } | Refusal {
  const tonight = cafeNight(now)
  if (night < tonight) return { ok: false, fields: { night: BOOKING_MESSAGES.nightPast } }
  if (night > addNights(tonight, MAX_NIGHTS_AHEAD)) return { ok: false, fields: { night: BOOKING_MESSAGES.nightFar } }
  const arrivesAt = cafeTime(night, time)
  const { opens, closes } = openingWindow(night)
  if (arrivesAt < opens || arrivesAt >= closes) return { ok: false, fields: { time: BOOKING_MESSAGES.timeClosed } }
  if (arrivesAt <= now) return { ok: false, fields: { time: BOOKING_MESSAGES.timePast } }
  return { ok: true, arrivesAt }
}

/** Checks a pickup time (HH:MM café time) for tonight's café night at `now`. */
export function checkPickup(time: string, now: Date): { ok: true; night: string; pickupAt: Date } | Refusal {
  const night = cafeNight(now)
  const pickupAt = cafeTime(night, time)
  const { opens, closes } = openingWindow(night)
  if (pickupAt < opens || pickupAt >= closes) return { ok: false, fields: { pickup: BOOKING_MESSAGES.pickupClosed } }
  if (pickupAt.getTime() < now.getTime() + PICKUP_LEAD_MINUTES * MINUTE) {
    return { ok: false, fields: { pickup: BOOKING_MESSAGES.pickupSoon } }
  }
  return { ok: true, night, pickupAt }
}

/**
 * HH:MM for every SLOT_MINUTES step of `night` that is open, after `after`, each time once: on the
 * night the clocks go back, 01:00 to 01:45 come round twice and are offered once (cafeTime reads
 * them as one of the two).
 */
function slots(night: string, after: Date): string[] {
  const { opens, closes } = openingWindow(night)
  const step = SLOT_MINUTES * MINUTE
  // Café time is a whole number of hours from UTC, so a UTC quarter hour is a café quarter hour.
  const from = Math.max(opens.getTime(), after.getTime() + 1)
  const times: string[] = []
  for (let t = Math.ceil(from / step) * step; t < closes.getTime(); t += step) {
    const time = clockTime(new Date(t))
    if (!times.includes(time)) times.push(time)
  }
  return times
}

/** The arrival times the page offers for `night`: open, and still ahead. */
export function arrivalSlots(night: string, now: Date): string[] {
  return slots(night, now)
}

/** The pickup times the page offers tonight: open, and far enough ahead to be made. */
export function pickupSlots(now: Date): string[] {
  return slots(cafeNight(now), new Date(now.getTime() + PICKUP_OFFER_MINUTES * MINUTE - 1))
}
