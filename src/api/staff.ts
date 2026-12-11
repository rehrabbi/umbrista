import type { ListKind, LoginInput, NewStatus, StaffList, StaffMe, StatusKind } from '../../shared/staff'

/*
 * The staff page's calls to the staff functions (api/staff/*). The session lives in an HttpOnly
 * cookie the page never sees; the browser sends it with each same-origin request.
 *
 * A failure is a StaffError whose message says what happened and what to do. `signedOut` means
 * the session is gone (it ended, or was never there): the page shows the sign-in form again.
 */

export type StaffErrorKind = 'signedOut' | 'refused' | 'busy' | 'network' | 'server'

export class StaffError extends Error {
  constructor(
    readonly kind: StaffErrorKind,
    message: string,
    readonly status = 0,
  ) {
    super(message)
    this.name = 'StaffError'
  }
}

const SIGNED_OUT = 'Your session has ended. Please sign in again.'

/** A reply's `error`, if it is a short plain sentence (the server only sends fixed ones). */
async function said(response: Response): Promise<string | null> {
  try {
    const error = ((await response.json()) as { error?: unknown } | null)?.error
    return typeof error === 'string' && error.length > 0 && error.length <= 200 ? error : null
  } catch {
    return null
  }
}

function minutes(seconds: number): string {
  const count = Math.ceil(seconds / 60)
  return count <= 1 ? 'about a minute' : `about ${count} minutes`
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(path, { credentials: 'same-origin', ...init })
  } catch {
    throw new StaffError('network', 'We could not reach the café. Check your connection and try again.')
  }
}

function post(path: string, body: unknown): Promise<Response> {
  return send(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}

/** The error for a reply that is not the one asked for. */
async function failure(response: Response): Promise<StaffError> {
  const { status } = response
  if (status === 401) return new StaffError('signedOut', SIGNED_OUT, status)
  if (status === 429) {
    const wait = Number(response.headers.get('Retry-After')) || 0
    return new StaffError('busy', `Too many tries for now. Please wait ${wait > 0 ? minutes(wait) : 'a little while'} and try again.`, status)
  }
  if (status >= 400 && status < 500) return new StaffError('refused', (await said(response)) ?? 'That could not be done.', status)
  return new StaffError('server', 'Something went wrong on our side. Please try again in a moment.', status)
}

async function data<T>(response: Response): Promise<T> {
  if (response.status !== 200) throw await failure(response)
  try {
    return (await response.json()) as T
  } catch {
    throw new StaffError('server', 'Something went wrong on our side. Please try again in a moment.', response.status)
  }
}

/** Who is signed in, or null if no one is. */
export async function whoIsSignedIn(): Promise<StaffMe | null> {
  const response = await send('/api/staff/me')
  if (response.status === 401) return null
  return data<StaffMe>(response)
}

/** Signs in. A wrong email or password is a `refused` error in the server's own words. */
export async function signIn(details: LoginInput): Promise<void> {
  const response = await post('/api/staff/login', details)
  if (response.status === 204) return
  if (response.status === 401) throw new StaffError('refused', (await said(response)) ?? 'That email and password do not match.', 401)
  throw await failure(response)
}

/**
 * Starts a demo session: invented records, no account. Resolves on the server's 204; a refusal
 * (too many starts) is an error that says how long to wait.
 */
export async function startDemo(): Promise<void> {
  const response = await post('/api/staff/demo', {})
  if (response.status !== 204) throw await failure(response)
}

/** Signs out (or leaves the demo): the server deletes the session and clears the cookie. */
export async function signOut(): Promise<void> {
  const response = await post('/api/staff/logout', {})
  if (response.status !== 204) throw await failure(response)
}

/** One of the three lists, tonight first. */
export async function fetchList<Row>(kind: ListKind): Promise<StaffList<Row>> {
  return data<StaffList<Row>>(await send(`/api/staff/list?kind=${kind}`))
}

/** Changes a record's status. Resolves only on the server's 204. */
export async function changeStatus(kind: StatusKind, id: string, status: NewStatus): Promise<void> {
  const response = await post('/api/staff/update', { kind, id, status })
  if (response.status !== 204) throw await failure(response)
}
