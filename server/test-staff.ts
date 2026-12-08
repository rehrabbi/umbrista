import type pg from 'pg'
import type { Queryable } from './ratelimit.js'
import { createSession } from './session.js'

/*
 * The staff functions' tests: a staff member in the test database, and the headers of a signed-in
 * request from the site itself.
 */

/** The site's own host and origin, as a browser on the site sends them. */
export const SAME_SITE = { host: 'umbrista.example', origin: 'https://umbrista.example' } as const

/** Adds a staff member as the owner (the app's role cannot). Returns their id. */
export async function addStaff(owner: pg.Client, name = 'Mara Quint', email = 'mara@example.com'): Promise<string> {
  const { rows } = await owner.query<{ id: string }>(
    `insert into public.staff (email, name, password_hash) values ($1, $2, 'not a hash') returning id`,
    [email, name],
  )
  const id = rows[0]?.id
  if (!id) throw new Error('The test staff member was not added.')
  return id
}

/** The headers of a request from the site with a new session for `staffId` (null: a demo session). */
export async function signedIn(app: Queryable, staffId: string | null): Promise<Record<string, string>> {
  const token = await createSession(staffId, staffId === null, app)
  return { ...SAME_SITE, cookie: `__Host-umbrista_session=${token}` }
}
