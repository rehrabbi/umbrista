import type { CSSProperties } from 'react'
import './Scatter.css'

type Vars = CSSProperties & Record<`--${string}`, string | number>

/** A coffee bean: where it lies (% of its scene), how deep (how far it drifts), how it turns, how big (rem). */
export type Bean = readonly [x: number, y: number, depth: number, spin: number, size: number]

/**
 * Coffee beans scattered over a part of a page, for the eye only: each drifts up past the visitor
 * as they scroll, the deeper ones further and softer, turning as they go (Scatter.css). Its parent
 * is `position: relative` and isolated; the beans lie behind its content. Pages load it lazily,
 * after the page itself has loaded, so it never touches the first paint.
 */
export default function Scatter({ beans, className }: { beans: readonly Bean[]; className?: string }) {
  return (
    <div className={['scatter', className].filter(Boolean).join(' ')} aria-hidden="true">
      {beans.map(([x, y, depth, spin, size], index) => {
        const style: Vars = { '--x': `${x}%`, '--y': `${y}%`, '--depth': depth, '--spin': `${spin}deg`, '--size': `${size}rem` }
        return (
          <svg key={index} className={depth < 1 ? 'scatter-bean is-far' : 'scatter-bean'} viewBox="0 0 20 28" style={style}>
            <ellipse cx="10" cy="14" rx="9" ry="13" className="scatter-body" />
            <ellipse cx="7" cy="10" rx="3" ry="5.5" className="scatter-shine" />
            <path d="M10 2 C 5.5 9, 14.5 19, 10 26" className="scatter-crease" />
          </svg>
        )
      })}
    </div>
  )
}
