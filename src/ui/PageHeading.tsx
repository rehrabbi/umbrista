import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useFocusOnNavigation } from '../app/useRouteFocus'
import { KineticTitle } from '../pages/landing/KineticTitle'
import './PageHeading.css'

/**
 * The page's one h1. It takes focus after in-app navigation, so it can be focused but is not a tab
 * stop. A heading that is plain text rises into place letter by letter as the page opens, as the
 * landing's title does (KineticTitle; only with motion allowed, which its CSS checks).
 */
export function PageHeading({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useFocusOnNavigation(ref)
  return (
    <h1 ref={ref} tabIndex={-1} className={['page-heading', className].filter(Boolean).join(' ')}>
      {typeof children === 'string' ? <KineticTitle text={children} rise /> : children}
    </h1>
  )
}
