import { useState } from 'react'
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
 */
export function StaffView({ me, onSignedOut }: { me: StaffMe; onSignedOut: (notice: string | null) => void }) {
  const [leaving, setLeaving] = useState(false)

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
        <section className="staff-who staff-demo-banner" aria-label="Demo">
          <p>
            <strong>This is the demo: invented records, reset every night.</strong>
          </p>
          <Button variant="secondary" loading={leaving} onClick={leave}>
            Leave the demo
          </Button>
        </section>
      ) : (
        <div className="staff-who">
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
