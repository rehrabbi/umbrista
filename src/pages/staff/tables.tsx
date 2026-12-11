import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { CAFE, clockTime } from '../../../shared/hours'
import { formatTotal } from '../../../shared/money'
import { LIST_LIMIT, type ListKind, type NewStatus, type OrderRow, type ReservationRow, type StatusKind, type SubscriberRow } from '../../../shared/staff'
import { StaffError, changeStatus, fetchList } from '../../api/staff'
import { Button } from '../../ui/Button'
import { toast } from '../../ui/toast-store'
import { nightLabel } from '../forms'

/*
 * The staff view's three lists, as tables: each named by its caption, with the code (or the email
 * address) as each row's header. Reservations and orders come tonight first, as the server sends
 * them. A status changes on the page only after the server has said 204. When the server sent only
 * the first LIST_LIMIT rows of more, the table says so under its caption (security audit L8).
 */

type OnError = (error: unknown) => void

const STATUS: Record<string, string> = {
  booked: 'Booked',
  seated: 'Seated',
  placed: 'Placed',
  ready: 'Ready',
  collected: 'Collected',
}

const JOINED = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: CAFE.timeZone })

type ListState<Row> = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; tonight: string; rows: Row[]; truncated: boolean }

/** One list from the server, loaded on arrival, a way to load it again, and a way to change one of its rows. */
function useList<Row extends { id: string }>(kind: ListKind, onError: OnError) {
  const [state, setState] = useState<ListState<Row>>({ kind: 'loading' })
  const report = useRef(onError)
  const live = useRef(true)

  useEffect(() => {
    report.current = onError
  })

  const fetchRows = useCallback(() => {
    fetchList<Row>(kind).then(
      (list) => {
        if (live.current) setState({ kind: 'ready', ...list })
      },
      (error: unknown) => {
        if (!live.current) return
        setState({ kind: 'failed' })
        report.current(error)
      },
    )
  }, [kind])

  useEffect(() => {
    live.current = true
    fetchRows()
    return () => {
      live.current = false
    }
  }, [fetchRows])

  const retry = () => {
    setState({ kind: 'loading' })
    fetchRows()
  }

  const change = useCallback((id: string, patch: Partial<Row>) => {
    setState((current) =>
      current.kind === 'ready' ? { ...current, rows: current.rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) } : current,
    )
  }, [])

  /**
   * A status change the server refused (404: no such record; 422: it has moved on, say another
   * staff member collected it) is said, and the list loads again so the row shows what is true.
   */
  const onChangeError = (error: unknown) => {
    report.current(error)
    if (error instanceof StaffError && (error.status === 404 || error.status === 422)) fetchRows()
  }

  return { state, retry, refresh: fetchRows, change, onChangeError }
}

/** A table with its caption, scrollable sideways on a narrow screen, and its loading, failed and empty rows. */
function StaffTable({
  caption,
  columns,
  state,
  empty,
  retry,
  refresh,
  children,
}: {
  caption: string
  columns: string[]
  state: ListState<unknown>
  empty: string
  retry: () => void
  refresh: () => void
  children: ReactNode
}) {
  const captionId = useId()
  const truncatedId = useId()
  const truncated = state.kind === 'ready' && state.truncated === true
  const notice = (content: ReactNode) => (
    <tr>
      <td colSpan={columns.length} className="staff-notice">
        {content}
      </td>
    </tr>
  )

  let body: ReactNode = children
  if (state.kind === 'loading') body = notice('Loading…')
  else if (state.kind === 'failed') {
    body = notice(
      <>
        This list could not be loaded.{' '}
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      </>,
    )
  } else if (state.rows.length === 0) body = notice(empty)

  return (
    <section className="staff-list">
      <div className="staff-list-actions">
        <Button variant="secondary" className="staff-action" aria-label={`Refresh ${caption}`} onClick={refresh}>
          Refresh
        </Button>
      </div>
      <div className="staff-scroll" role="region" aria-labelledby={captionId} tabIndex={0}>
        <table className="staff-table" aria-labelledby={captionId} aria-describedby={truncated ? truncatedId : undefined}>
          <caption>
            <span id={captionId}>{caption}</span>
            {truncated ? (
              <span id={truncatedId} className="staff-notice staff-truncated">
                Showing the first {LIST_LIMIT}. More are not shown.
              </span>
            ) : null}
          </caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>
    </section>
  )
}

/** A status change as a button whose name includes the record's code ("Seat UMB-7KQ2XD"). */
function StatusButton({
  kind,
  id,
  code,
  status,
  label,
  onDone,
  onError,
}: {
  kind: StatusKind
  id: string
  code: string
  status: NewStatus
  label: string
  onDone: (status: NewStatus) => void
  onError: OnError
}) {
  const [busy, setBusy] = useState(false)
  const press = async () => {
    setBusy(true)
    try {
      await changeStatus(kind, id, status)
      onDone(status)
    } catch (error) {
      onError(error)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant="secondary" className="staff-action" loading={busy} aria-label={`${label} ${code}`} onClick={press}>
      {label}
    </Button>
  )
}

/**
 * Keeps a keyboard user's place after a status change, whose button then goes away: once the
 * row shows its new status, focus moves to the row's next action, or else to the row's header.
 * `changed()` is called when the server has said 204, before the row updates.
 */
function useKeptFocus(status: string) {
  const header = useRef<HTMLTableCellElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  /** The status the row had when a change was confirmed, until the row shows the new one. */
  const from = useRef<string | null>(null)

  useEffect(() => {
    if (from.current === null || from.current === status) return
    from.current = null
    const next = actions.current?.querySelector('button') ?? header.current
    next?.focus()
  }, [status])

  const changed = useCallback(() => {
    from.current = status
  }, [status])

  return { header, actions, changed }
}

/** Says a change aloud through the toasts' polite region ("Table UMB-7KQ2XD seated."). */
function announce(message: string): void {
  toast(message, { kind: 'success' })
}

function ReservationLine({
  reservation,
  tonight,
  onSeated,
  onError,
}: {
  reservation: ReservationRow
  tonight: string
  onSeated: () => void
  onError: OnError
}) {
  const { header, actions, changed } = useKeptFocus(reservation.status)
  return (
    <tr>
      <th scope="row" ref={header} tabIndex={-1}>
        {reservation.code}
      </th>
      <td>{nightLabel(reservation.night, tonight)}</td>
      <td>{clockTime(new Date(reservation.arrivesAt))}</td>
      <td>{reservation.party}</td>
      <td>{reservation.name}</td>
      <td>{reservation.phone}</td>
      <td>{STATUS[reservation.status]}</td>
      <td>
        <div className="staff-actions" ref={actions}>
          {reservation.status === 'booked' ? (
            <StatusButton
              kind="reservations"
              id={reservation.id}
              code={reservation.code}
              status="seated"
              label="Seat"
              onDone={() => {
                changed()
                announce(`Table ${reservation.code} seated.`)
                onSeated()
              }}
              onError={onError}
            />
          ) : null}
        </div>
      </td>
    </tr>
  )
}

export function ReservationsTable({ onError }: { onError: OnError }) {
  const { state, retry, refresh, change, onChangeError } = useList<ReservationRow>('reservations', onError)
  return (
    <StaffTable
      caption="Reservations"
      columns={['Code', 'Night', 'Arrives (café time)', 'Party', 'Name', 'Phone', 'Status', 'Change']}
      state={state}
      empty="No reservations from tonight on."
      retry={retry}
      refresh={refresh}
    >
      {state.kind === 'ready'
        ? state.rows.map((reservation) => (
            <ReservationLine
              key={reservation.id}
              reservation={reservation}
              tonight={state.tonight}
              onSeated={() => change(reservation.id, { status: 'seated' })}
              onError={onChangeError}
            />
          ))
        : null}
    </StaffTable>
  )
}

function OrderLine({
  order,
  tonight,
  onChanged,
  onError,
}: {
  order: OrderRow
  tonight: string
  onChanged: (status: OrderRow['status']) => void
  onError: OnError
}) {
  const { header, actions, changed } = useKeptFocus(order.status)
  const button = (status: 'ready' | 'collected', label: string) => (
    <StatusButton
      kind="orders"
      id={order.id}
      code={order.code}
      status={status}
      label={label}
      onDone={() => {
        changed()
        announce(`Order ${order.code} ${status}.`)
        onChanged(status)
      }}
      onError={onError}
    />
  )
  return (
    <tr>
      <th scope="row" ref={header} tabIndex={-1}>
        {order.code}
      </th>
      <td>{nightLabel(order.night, tonight)}</td>
      <td>{clockTime(new Date(order.pickupAt))}</td>
      <td>{order.name}</td>
      <td>{order.phone}</td>
      <td>
        <ul className="staff-lines">
          {order.lines.map((line, index) => (
            <li key={index}>
              {line.qty} × {line.name}
            </li>
          ))}
        </ul>
      </td>
      <td>{formatTotal(order.total)}</td>
      <td>{STATUS[order.status]}</td>
      <td>
        <div className="staff-actions" ref={actions}>
          {order.status === 'placed' ? button('ready', 'Ready') : null}
          {order.status !== 'collected' ? button('collected', 'Collected') : null}
        </div>
      </td>
    </tr>
  )
}

export function OrdersTable({ onError }: { onError: OnError }) {
  const { state, retry, refresh, change, onChangeError } = useList<OrderRow>('orders', onError)
  return (
    <StaffTable
      caption="Orders"
      columns={['Code', 'Night', 'Pickup (café time)', 'Name', 'Phone', 'Order', 'Total', 'Status', 'Change']}
      state={state}
      empty="No orders from tonight on."
      retry={retry}
      refresh={refresh}
    >
      {state.kind === 'ready'
        ? state.rows.map((order) => (
            <OrderLine
              key={order.id}
              order={order}
              tonight={state.tonight}
              onChanged={(status) => change(order.id, { status })}
              onError={onChangeError}
            />
          ))
        : null}
    </StaffTable>
  )
}

export function SubscribersTable({ onError }: { onError: OnError }) {
  const { state, retry, refresh } = useList<SubscriberRow>('subscribers', onError)
  return (
    <StaffTable
      caption="The list"
      columns={['Email address', 'Joined']}
      state={state}
      empty="No one is on the list yet."
      retry={retry}
      refresh={refresh}
    >
      {state.kind === 'ready'
        ? state.rows.map((subscriber) => (
            <tr key={subscriber.id}>
              <th scope="row">{subscriber.email}</th>
              <td>{JOINED.format(new Date(subscriber.joinedAt))}</td>
            </tr>
          ))
        : null}
    </StaffTable>
  )
}
