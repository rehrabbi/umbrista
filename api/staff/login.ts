import { LoginInput } from '../../shared/staff.js'
import { BodyError, MESSAGES, fail, noContent, readJson } from '../../server/http.js'
import { DUMMY_HASH, verifyPassword } from '../../server/password.js'
import { accountKey, hit, visitorKey } from '../../server/ratelimit.js'
import { findStaff } from '../../server/repo/staff.js'
import { createSession, sessionCookie } from '../../server/session.js'
import { staffFunction, type StaffDeps } from '../../server/staff.js'

/** Sign-ins a visitor may try in 15 minutes (Global Constraints). */
const ATTEMPTS = 10
const WINDOW = 15 * 60
/** Sign-ins one email address may be tried with in an hour, from any number of visitors (audit L3). */
const ACCOUNT_ATTEMPTS = 20
const ACCOUNT_WINDOW = 60 * 60

/**
 * POST /api/staff/login `{ email, password }`: starts a staff session and sets its cookie. 204.
 *
 * A wrong password and an unknown email get the same 401, after the same work: exactly one bcrypt
 * compare each (an unknown email is compared against a dummy hash at the same cost). Every attempt
 * counts against the visitor's limit before bcrypt runs: the 11th in 15 minutes is 429. It also
 * counts against the email address's own limit, whoever sends it and whether or not the address
 * is a staff member's, so the answer reveals nothing: the 21st in an hour is the same 429.
 */
export function login(deps: StaffDeps = {}) {
  const verify = deps.verify ?? verifyPassword

  return staffFunction('/api/staff/login', 'POST', deps, async ({ req, res, db }) => {
    let body: unknown
    try {
      body = await readJson(req)
    } catch (error) {
      const status = error instanceof BodyError ? error.status : 400
      return fail(res, status, status === 413 ? MESSAGES.tooLarge : MESSAGES.badRequest)
    }
    const parsed = LoginInput.safeParse(body)
    if (!parsed.success) return fail(res, 400, MESSAGES.badRequest)
    const { email, password } = parsed.data

    const limit = await hit(visitorKey(req), 'staff-login', ATTEMPTS, WINDOW, db)
    if (!limit.ok) {
      res.setHeader('Retry-After', String(limit.retryAfter))
      return fail(res, 429, MESSAGES.tooMany)
    }
    const account = await hit(accountKey(email), 'staff-login-account', ACCOUNT_ATTEMPTS, ACCOUNT_WINDOW, db)
    if (!account.ok) {
      res.setHeader('Retry-After', String(account.retryAfter))
      return fail(res, 429, MESSAGES.tooMany)
    }

    const staff = await findStaff(db, email)
    const matches = await verify(password, staff?.passwordHash ?? DUMMY_HASH)
    if (!staff || !matches) return fail(res, 401, MESSAGES.signIn)

    const token = await createSession(staff.id, false, db)
    res.setHeader('Set-Cookie', sessionCookie(token, false))
    noContent(res)
  })
}

export default login()
