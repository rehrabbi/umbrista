import { useEffect, useState } from 'react'
import type { StaffMe } from '../../shared/staff'
import { whoIsSignedIn } from '../api/staff'
import { PageHeading } from '../ui/PageHeading'
import { SignIn } from './staff/SignIn'
import { StaffView } from './staff/StaffView'
import './Staff.css'

type State = { kind: 'checking' } | { kind: 'signedOut'; notice: string | null } | { kind: 'signedIn'; me: StaffMe }

/**
 * The staff page: the sign-in form, or, once signed in, tonight's reservations, orders and the
 * list, with the status changes staff make. Whether someone is signed in is the server's to say
 * (the session cookie is HttpOnly); the page asks on arrival. It is never indexed.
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

  const signedIn = async () => {
    try {
      const me = await whoIsSignedIn()
      setState(me ? { kind: 'signedIn', me } : { kind: 'signedOut', notice: null })
    } catch (error) {
      setState({ kind: 'signedOut', notice: error instanceof Error ? error.message : null })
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
        <SignIn notice={state.notice} onSignedIn={signedIn} />
      ) : (
        <StaffView me={state.me} onSignedOut={(notice) => setState({ kind: 'signedOut', notice })} />
      )}
    </div>
  )
}
