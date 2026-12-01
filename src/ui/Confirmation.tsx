import { useEffect, useId, useRef, type ReactNode } from 'react'
import './Confirmation.css'

/** What every confirmation says (Global Constraints): this café is invented, and nothing will happen. */
export const CONFIRMATION_HONESTY = 'Umbrista is a design project, not a real café. Nothing is prepared, and no one will call.'

/**
 * A form's confirmation, shown in its place: a heading that takes focus as it appears (so a screen
 * reader announces it), what was done, and the honesty note.
 */
export function Confirmation({ title, children, honesty = CONFIRMATION_HONESTY }: { title: string; children: ReactNode; honesty?: string }) {
  const headingId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [])

  return (
    <section className="confirmation" aria-labelledby={headingId}>
      <h2 id={headingId} ref={heading} tabIndex={-1} className="confirmation-title">
        {title}
      </h2>
      {children}
      <p className="confirmation-honesty">{honesty}</p>
    </section>
  )
}

/** A reservation or order code, set so it reads clearly aloud and on screen. */
export function Code({ children }: { children: string }) {
  return <strong className="confirmation-code">{children}</strong>
}
