import { useEffect, useRef, useState } from 'react'
import type { StaffMe } from '../../../shared/staff'
import { StaffError, signOut } from '../../api/staff'
import { Button } from '../../ui/Button'
import { toast } from '../../ui/toast-store'
import { OrdersTable, ReservationsTable, SubscribersTable } from './tables'

/**
 * What a signed-in staff member sees: who they are, a way to sign out, and the three lists. A demo
 * session sees the same lists and buttons on the demo's invented records, under a banner that says
 * so, with a way to leave the demo instead.
 * `onSignedOut` takes the page back to the sign-in form, with a notice if the session ended on its own.
 * With `focus` (the visitor has just signed in or started the demo), the banner or the "Signed in
 * as" line takes focus, so the change is announced and the keyboard starts from the new view.
 */
export function StaffView({
  me,
  focus = false,
  onSignedOut,
}: {
  me: StaffMe
  focus?: boolean
  onSignedOut: (notice: string | null) => void
}) {
  const [leaving, setLeaving] = useState(false)
  const bannerRef = useRef<HTMLElement>(null)
  const whoRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (focus) (bannerRef.current ?? whoRef.current)?.focus()
  }, [focus])

  const leave = async () => {
    setLeaving(true)
    try {
      await signOut()
      onSignedOut(null)
    } catch (error) {
      setLeaving(false)
      toast(error instanceof StaffError ? error.message : 'Something went wrong. Please try again.', { kind: 'error' })
    }
  }

  /** A call failed: a session that has ended goes back to sign-in; anything else is said in a toast. */
  const failed = (error: unknown) => {
    if (error instanceof StaffError && error.kind === 'signedOut') return onSignedOut(error.message)
    toast(error instanceof StaffError ? error.message : 'Something went wrong. Please try again.', { kind: 'error' })
  }

  return (
    <div className="staff-view">
      {me.demo ? (
        <section ref={bannerRef} tabIndex={-1} className="staff-who staff-demo-banner" aria-label="Demo">
          <p>
            <strong>This is the demo: invented records, reset every night.</strong>
          </p>
          <Button variant="secondary" loading={leaving} onClick={leave}>
            Leave the demo
          </Button>
        </section>
      ) : (
        <div ref={whoRef} tabIndex={-1} className="staff-who">
          <p>
            Signed in as <strong>{me.name}</strong>.
          </p>
          <Button variant="secondary" loading={leaving} onClick={leave}>
            Sign out
          </Button>
        </div>
      )}
      <ReservationsTable onError={failed} />
      <OrdersTable onError={failed} />
      <SubscribersTable onError={failed} />
    </div>
  )
}
