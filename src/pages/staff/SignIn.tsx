import { useState, type FormEvent } from 'react'
import { fieldErrors } from '../../../shared/schemas'
import { LoginInput } from '../../../shared/staff'
import { StaffError, signIn } from '../../api/staff'
import { Button } from '../../ui/Button'
import { Field } from '../../ui/Field'
import { focusFirstError } from '../forms'

/**
 * The staff sign-in form: an email address and a password, with the autocomplete names a password
 * manager looks for, and nothing that stops one (no blocked paste, no autocomplete="off"). A
 * refusal is announced in the server's own words and the email is kept.
 */
export function SignIn({ notice, onSignedIn }: { notice: string | null; onSignedIn: () => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [problem, setProblem] = useState<string | null>(notice)
  const [sending, setSending] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (sending) return
    const form = event.currentTarget
    const parsed = LoginInput.safeParse({ email, password })
    if (!parsed.success) {
      setFields(fieldErrors(parsed.error))
      return focusFirstError(form)
    }
    setSending(true)
    setProblem(null)
    try {
      await signIn(parsed.data)
      await onSignedIn()
    } catch (error) {
      setProblem(error instanceof StaffError ? error.message : 'Something went wrong. Please try again in a moment.')
      setSending(false)
    }
  }

  return (
    <form className="form staff-sign-in" noValidate onSubmit={submit}>
      <p className="page-lede">For the café’s staff. Sign in with the email address and password the café gave you.</p>
      {problem ? (
        <p className="staff-problem" role="alert">
          {problem}
        </p>
      ) : null}
      <Field
        label="Email address"
        type="email"
        name="email"
        autoComplete="username"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value)
          setFields({})
        }}
        error={fields.email}
      />
      <Field
        label="Password"
        type="password"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value)
          setFields({})
        }}
        error={fields.password}
      />
      <div className="form-actions">
        <Button type="submit" loading={sending}>
          Sign in
        </Button>
      </div>
    </form>
  )
}
