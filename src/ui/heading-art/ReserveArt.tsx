import './ReserveArt.css'

/** Reserve a table: the reserved card stands up on the table, and a candle is lit beside it. */
export function ReserveArt() {
  return (
    <span className="reserve-table">
      <span className="reserve-card">
        <span className="card-big">Reserve</span>
        <span className="card-sub">a table</span>
        <span className="card-mark">Umbrista</span>
      </span>
      <span className="reserve-candle" />
    </span>
  )
}
