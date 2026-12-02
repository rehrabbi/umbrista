import { useState } from 'react'
import { StaffError, startDemo } from '../../api/staff'
import { Button } from '../../ui/Button'

/**
 * The way into the staff demo, beside the sign-in form: for anyone without an account, such as a
 * reviewer. It opens the same staff view on invented records, which reset every night; nothing real
 * is shown or changed.
 *
 * `onStarted` runs after the server's 204, and answers with a problem to show if the page still
 * cannot see the session (null when all is well): the button is then free again.
 */
export function DemoEntry({ onStarted }: { onStarted: () => Promise<string | null> }) {
  const [problem, setProblem] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)

  const start = async () => {
    if (starting) return
    setStarting(true)
    setProblem(null)
    let outcome: string | null
    try {
      await startDemo()
      outcome = await onStarted()
    } catch (error) {
      outcome = error instanceof StaffError ? error.message : 'Something went wrong. Please try again in a moment.'
    }
    // On success the page shows the demo instead of this; otherwise the button is free again.
    if (outcome !== null) {
      setProblem(outcome)
      setStarting(false)
    }
  }

  return (
    <section className="staff-demo-entry" aria-labelledby="staff-demo-entry-title">
      <h2 id="staff-demo-entry-title">No account?</h2>
      <p>
        Try the staff view on invented records, with no account needed. Seat a table or get an order ready: nothing
        real is shown or changed, and the demo resets every night.
      </p>
      {problem ? (
        <p className="staff-problem" role="alert">
          {problem}
        </p>
      ) : null}
      <Button variant="secondary" loading={starting} onClick={start}>
        Try the staff view
      </Button>
    </section>
  )
}
