import { z } from './zod.js'

/*
 * What the staff view and its functions agree on: the sign-in request, the three lists, the
 * status changes a staff member may make, and the rows the lists send back.
 */

/** The longest password sign-in accepts. bcrypt reads only the first 72 bytes of one. */
export const MAX_PASSWORD = 200

/**
 * The sign-in request. The email must be one `create-staff` would accept (`z.email()`, ASCII
 * only), so anything else is refused with a 400 before any rate limit counts it: a spelling such
 * as `İ`, which Postgres's `lower()` and JavaScript's `toLowerCase()` fold differently, can then
 * never give one account several per-account buckets (review m3).
 */
export const LoginInput = z.strictObject({
  email: z
    .string({ error: 'Enter your email address.' })
    .trim()
    .min(1, 'Enter your email address.')
    .max(254, 'Enter your email address.')
    .pipe(z.email('Enter your email address.')),
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.').max(MAX_PASSWORD, 'Enter your password.'),
})
export type LoginInput = z.output<typeof LoginInput>

/** The three lists, as `GET /api/staff/list?kind=…` names them. */
export const LIST_KINDS = ['reservations', 'orders', 'subscribers'] as const
export type ListKind = (typeof LIST_KINDS)[number]

/** The records whose status a staff member changes. */
export type StatusKind = Exclude<ListKind, 'subscribers'>

export type ReservationStatus = 'booked' | 'seated'
export type OrderStatus = 'placed' | 'ready' | 'collected'
/** A status a staff member can set. */
export type NewStatus = 'seated' | 'ready' | 'collected'

/**
 * Each status a staff member may set, and the statuses it may be set from. Nothing moves
 * backwards: a table is seated once, and an order is made ready and then collected (or collected
 * straight away).
 */
const STEPS: Record<StatusKind, Partial<Record<NewStatus, readonly string[]>>> = {
  reservations: { seated: ['booked'] },
  orders: { ready: ['placed'], collected: ['placed', 'ready'] },
}

/** The statuses `status` may be set from on `kind`, or null if it is not a status for that kind. */
export function stepsTo(kind: StatusKind, status: string): readonly string[] | null {
  const steps: Record<string, readonly string[] | undefined> = STEPS[kind]
  return Object.hasOwn(steps, status) ? (steps[status] ?? null) : null
}

export const StatusInput = z.strictObject({
  kind: z.enum(['reservations', 'orders']),
  /** Checked by the function: anything but a UUID string is answered as a record that is not there. */
  id: z.unknown(),
  status: z.string().max(20),
})
export type StatusInput = z.output<typeof StatusInput>

export interface ReservationRow {
  id: string
  code: string
  /** The café night, YYYY-MM-DD. */
  night: string
  /** ISO 8601. */
  arrivesAt: string
  party: number
  name: string
  phone: string
  status: ReservationStatus
}

export interface OrderRow {
  id: string
  code: string
  night: string
  /** ISO 8601. */
  pickupAt: string
  name: string
  phone: string
  /** In hundredths of a crown. */
  total: number
  status: OrderStatus
  lines: { name: string; qty: number }[]
}

export interface SubscriberRow {
  id: string
  email: string
  /** ISO 8601. */
  joinedAt: string
}

/** The most rows one list sends (server/repo/staff.ts); the page says so when there were more. */
export const LIST_LIMIT = 200

/**
 * A list's reply: tonight's café night on the server's clock, the rows, tonight first, and whether
 * more rows exist than the LIST_LIMIT sent (security audit L8).
 */
export interface StaffList<Row> {
  tonight: string
  rows: Row[]
  truncated: boolean
}

/** `GET /api/staff/me`. */
export interface StaffMe {
  demo: boolean
  name: string
}
