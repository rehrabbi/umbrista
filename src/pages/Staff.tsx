import { useEffect, useState } from 'react'
import type { StaffMe } from '../../shared/staff'
import { whoIsSignedIn } from '../api/staff'
import { PageHeading } from '../ui/PageHeading'
import { DemoEntry } from './staff/DemoEntry'
import { SignIn } from './staff/SignIn'
import { StaffView } from './staff/StaffView'
import './Staff.css'

/** The password was right, but the next request carried no session (a cookie that was not kept). */
const SESSION_LOST =
  'The sign in did not finish: the session did not reach the server. Check that this site may keep cookies, then sign in again.'

type State = { kind: 'checking' } | { kind: 'signedOut'; notice: string | null } | { kind: 'signedIn'; me: StaffMe }

/**
 * The staff page: the sign-in form and the way into the demo, or, once signed in, tonight's
 * reservations, orders and the list, with the status changes staff make. A demo session sees the
 * same view on invented records, under a banner that says so. Whether someone is signed in, and
 * whether it is the demo, is the server's to say (the session cookie is HttpOnly); the page asks on
 * arrival. It is never indexed.
 */
export default function Staff() {
  const [state, setState] = useState<State>({ kind: 'checking' })

  useEffect(() => {
    let current = true
    whoIsSignedIn()
      .then((me) => {
        if (current) setState(me ? { kind: 'signedIn', me } : { kind: 'signedOut', notice: null })
      })
      .catch((error: unknown) => {
        if (current) setState({ kind: 'signedOut', notice: error instanceof Error ? error.message : null })
      })
    return () => {
      current = false
    }
  }, [])

  /**
   * The server accepted the password or started the demo: shows the staff view, or answers with
   * the problem to show if the session cannot be seen (the form stays, and is free again).
   */
  const signedIn = async (): Promise<string | null> => {
    try {
      const me = await whoIsSignedIn()
      if (me) {
        setState({ kind: 'signedIn', me })
        return null
      }
      return SESSION_LOST
    } catch (error) {
      return error instanceof Error ? error.message : 'Something went wrong. Please try again in a moment.'
    }
  }

  return (
    <div className="page staff">
      <meta name="robots" content="noindex" />
      <PageHeading>Staff</PageHeading>
      {state.kind === 'checking' ? (
        <p className="page-lede" role="status">
          Checking whether you are signed in…
        </p>
      ) : state.kind === 'signedOut' ? (
        <>
          <SignIn notice={state.notice} onSignedIn={signedIn} />
          <DemoEntry onStarted={signedIn} />
        </>
      ) : (
        <StaffView me={state.me} onSignedOut={(notice) => setState({ kind: 'signedOut', notice })} />
      )}
    </div>
  )
}
