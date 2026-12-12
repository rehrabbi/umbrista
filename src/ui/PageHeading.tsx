import { useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useFocusOnNavigation } from '../app/useRouteFocus'
import { KineticTitle } from '../pages/landing/KineticTitle'
import './PageHeading.css'

export interface PageHeadingProps {
  children: ReactNode
  className?: string
  /**
   * A drawing of the title for the eye (one of src/ui/heading-art). The title itself stays as text
   * for assistive technology, and the drawing is hidden from it.
   */
  art?: ReactNode
}

/**
 * The page's one h1. It takes focus after in-app navigation, so it can be focused but is not a tab
 * stop. A heading with art shows its drawing; one that is plain text rises into place letter by
 * letter as the page opens, as the landing's title does (KineticTitle; only with motion allowed,
 * which its CSS checks).
 */
export function PageHeading({ children, className, art }: PageHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null)
  useFocusOnNavigation(ref)
  let content = children
  if (art)
    content = (
      <>
        <span className="visually-hidden">{children}</span>
        <span className="heading-art" aria-hidden="true">
          {art}
        </span>
      </>
    )
  else if (typeof children === 'string') content = <KineticTitle text={children} rise />
  return (
    <h1 ref={ref} tabIndex={-1} className={['page-heading', className].filter(Boolean).join(' ')}>
      {content}
    </h1>
  )
}

/** Style with custom properties, for the drawn headings' letters. */
export type ArtVars = CSSProperties & Record<`--${string}`, string | number>

/*
 * The drawn headings live in src/ui/heading-art, one per page, each imported by its own page so
 * it loads with that page and adds no request of its own. They are drawn for the eye only: the
 * title stays as text (see PageHeading's art). Each plays once as the page opens, only with motion
 * allowed; with reduced motion the finished design is simply there.
 */

/**
 * A letterboard's letters never sit quite straight. A small tilt and lift from each letter's place,
 * the same on every visit.
 */
const tilt = (i: number) => `${(((i * 5) % 9) - 4) * 0.45}deg`
const lift = (i: number) => `${(((i * 53) % 7) - 3) * 0.01}em`

/** One span per character of a drawn heading, each told its place (--i) so the CSS can stagger them. */
export function ArtLetters({ text, crooked = false }: { text: string; crooked?: boolean }) {
  return [...text].map((ch, i) => {
    const style: ArtVars = { '--i': i }
    if (crooked) Object.assign(style, { '--tilt': tilt(i), '--lift': lift(i) })
    return (
      <span key={i} className={ch === '·' ? 'art-l art-dot' : 'art-l'} style={style}>
        {ch}
      </span>
    )
  })
}
