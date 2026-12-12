import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useFocusOnNavigation } from '../app/useRouteFocus'
import { KineticTitle } from '../pages/landing/KineticTitle'
import './PageHeading.css'

export interface PageHeadingProps {
  children: ReactNode
  className?: string
  /**
   * A drawing of the title for the eye (HeadingArt.tsx). The title itself stays as text for
   * assistive technology, and the drawing is hidden from it.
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
