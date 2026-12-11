import { LIST_LIMIT, stepsTo, type NewStatus, type OrderRow, type ReservationRow, type StatusKind, type SubscriberRow } from '../../shared/staff.js'
import type { Queryable } from '../ratelimit.js'

/*
 * The staff view's reads and writes: staff accounts, the three lists, and status changes. Every
 * query is parameterised; the only names put into SQL are the fixed table names below.
 *
 * The lists and status changes read and write one dataset: the real records in `public`, or the
 * staff demo's invented ones in `demo` (plan Task 16). The caller names the dataset and the tables
 * come from the fixed map below, never from rewriting the SQL; server/staff.ts picks the dataset
 * and the matching database role for each session.
 */

/** One list's rows, at most LIST_LIMIT, and whether more exist than were sent. */
export interface Listed<Row> {
  rows: Row[]
  truncated: boolean
}

/**
 * Each list asks for one row more than it sends: if that row comes back, the list was cut, and
 * the staff page says so rather than silently leaving later records out (security audit L8).
 */
const FETCH = LIST_LIMIT + 1

function cut<Row>(rows: Row[]): Listed<Row> {
  return { rows: rows.slice(0, LIST_LIMIT), truncated: rows.length > LIST_LIMIT }
}

/** Which records: the real ones, or the demo's. */
export type Dataset = 'public' | 'demo'

interface Tables {
  reservations: string
  orders: string
  orderLines: string
  subscribers: string
}

const DATASETS: Readonly<Record<Dataset, Readonly<Tables>>> = {
  public: { reservations: 'public.reservations', orders: 'public.orders', orderLines: 'public.order_lines', subscribers: 'public.subscribers' },
  demo: { reservations: 'demo.reservations', orders: 'demo.orders', orderLines: 'demo.order_lines', subscribers: 'demo.subscribers' },
}

/** The tables of `dataset`. Throws for anything that is not one, so no other name reaches the SQL. */
function tablesOf(dataset: Dataset): Readonly<Tables> {
  if (!Object.hasOwn(DATASETS, dataset)) throw new RangeError('That is not a dataset.')
  return DATASETS[dataset]
}

/** A staff member's sign-in details, found by email whatever its case. */
export async function findStaff(db: Queryable, email: string): Promise<{ id: string; passwordHash: string } | null> {
  const { rows } = await db.query<{ id: string; password_hash: string }>(
    'select id, password_hash from public.staff where lower(email) = lower($1)',
    [email],
  )
  const row = rows[0]
  return row ? { id: row.id, passwordHash: row.password_hash } : null
}

/** A staff member's name, or null if there is no such staff member. */
export async function staffName(db: Queryable, id: string): Promise<string | null> {
  const { rows } = await db.query<{ name: string }>('select name from public.staff where id = $1', [id])
  return rows[0]?.name ?? null
}

/**
 * Adds a staff account (scripts/create-staff.ts, as the owner: the app's role cannot). Returns its
 * id. An email already taken, whatever its case, throws Postgres's unique violation (23505).
 */
export async function insertStaff(db: Queryable, staff: { email: string; name: string; passwordHash: string }): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    'insert into public.staff (email, name, password_hash) values ($1, $2, $3) returning id',
    [staff.email, staff.name, staff.passwordHash],
  )
  const id = rows[0]?.id
  if (!id) throw new Error('The staff insert returned no row.')
  return id
}

/** Reservations in `dataset` from café night `from` on: tonight first, then each later night, by time. */
export async function listReservations(db: Queryable, dataset: Dataset, from: string): Promise<Listed<ReservationRow>> {
  const { reservations } = tablesOf(dataset)
  const { rows } = await db.query<Omit<ReservationRow, 'arrivesAt'> & { arrives_at: Date }>(
    `select id, code, to_char(night, 'YYYY-MM-DD') as night, arrives_at, party, name, phone, status
     from ${reservations}
     where night >= $1::date
     order by night, arrives_at, code
     limit ${FETCH}`,
    [from],
  )
  return cut(rows.map(({ arrives_at, ...row }) => ({ ...row, arrivesAt: arrives_at.toISOString() })))
}

/** Orders in `dataset` from café night `from` on, with their lines: tonight first, by pickup time. */
export async function listOrders(db: Queryable, dataset: Dataset, from: string): Promise<Listed<OrderRow>> {
  const { orders, orderLines } = tablesOf(dataset)
  const { rows } = await db.query<Omit<OrderRow, 'pickupAt'> & { pickup_at: Date }>(
    `select o.id, o.code, to_char(o.night, 'YYYY-MM-DD') as night, o.pickup_at, o.name, o.phone, o.total, o.status,
       coalesce(
         (select json_agg(json_build_object('name', l.name, 'qty', l.qty) order by l.line)
          from ${orderLines} l where l.order_id = o.id),
         '[]'::json
       ) as lines
     from ${orders} o
     where o.night >= $1::date
     order by o.night, o.pickup_at, o.code
     limit ${FETCH}`,
    [from],
  )
  return cut(rows.map(({ pickup_at, ...row }) => ({ ...row, pickupAt: pickup_at.toISOString() })))
}

/** The list in `dataset`, newest sign-up first. */
export async function listSubscribers(db: Queryable, dataset: Dataset): Promise<Listed<SubscriberRow>> {
  const { subscribers } = tablesOf(dataset)
  const { rows } = await db.query<{ id: string; email: string; created_at: Date }>(
    `select id, email, created_at from ${subscribers} order by created_at desc, id limit ${FETCH}`,
  )
  return cut(rows.map((row) => ({ id: row.id, email: row.email, joinedAt: row.created_at.toISOString() })))
}

/**
 * What a status change did: `changed` (set, with who and when), `same` (it already had that
 * status; who and when are left as they were), `refused` (it would move backwards) or `missing`
 * (no such record).
 */
export type StatusChange = 'changed' | 'same' | 'refused' | 'missing'

/**
 * Sets record `id`'s status in `dataset` to `status`, by staff member `staffId`, now: status, who
 * and when in one statement, and only from a status it may follow (shared/staff.ts). `id` must be a
 * UUID and `status` one the kind has; the caller checks both. A demo session has no staff member,
 * so in the demo `staffId` is null and who stays empty. An id from the other dataset is `missing`.
 */
export async function changeStatus(
  db: Queryable,
  dataset: Dataset,
  kind: StatusKind,
  id: string,
  status: NewStatus,
  staffId: string | null,
): Promise<StatusChange> {
  const from = stepsTo(kind, status)
  if (!from) throw new RangeError('That status is not one this kind of record has.')
  const tables = tablesOf(dataset)
  const table = kind === 'reservations' ? tables.reservations : tables.orders
  const updated = await db.query(
    `update ${table} set status = $2, status_changed_at = now(), status_changed_by = $3
     where id = $1 and status = any($4::text[])`,
    [id, status, staffId, from],
  )
  if (updated.rowCount === 1) return 'changed'
  const { rows } = await db.query<{ status: string }>(`select status from ${table} where id = $1`, [id])
  const current = rows[0]?.status
  if (current === undefined) return 'missing'
  return current === status ? 'same' : 'refused'
}
