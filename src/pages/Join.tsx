import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { SubscriberInput, fieldErrors } from '../../shared/schemas'
import { useSend } from '../api/useSend'
import { Button } from '../ui/Button'
import { Confirmation } from '../ui/Confirmation'
import { Field } from '../ui/Field'
import { PageHeading } from '../ui/PageHeading'
import { focusFirstError } from './forms'
import { LateScatter } from '../app/late'
import { GhostWord } from '../ui/scene/GhostWord'
import type { Bean } from '../ui/scene/Scatter'
import './Forms.css'

/** Beans behind the form, clear of the fields' middle. */
const BEANS: readonly Bean[] = [
  [-38, 4, 1.3, 200, 2.6],
  [-24, 30, 0.7, -140, 1.5],
  [-42, 58, 1.5, 160, 2.8],
  [112, 72, 0.8, -100, 1.6],
  [-30, 86, 1.1, 240, 2.2],
]

const HONESTY = 'Umbrista is a design project, not a real café. No email will ever be sent.'

/**
 * Join the list: an email address and nothing else. The reply is the same for a new address and
 * one already on the list. There is no mail service, so nothing is ever sent; the page says so,
 * and says news is posted in the Journal instead.
 */
export default function Join() {
  const [email, setEmail] = useState('')
  const { send, sending, fields, setFields, changed } = useSend<object>('/api/subscribers')
  const [joined, setJoined] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const element = event.currentTarget
    const parsed = SubscriberInput.safeParse({ email })
    if (!parsed.success) {
      setFields(fieldErrors(parsed.error))
      return focusFirstError(element)
    }
    const reply = await send(parsed.data)
    if (!reply) return focusFirstError(element)
    setJoined(true)
  }

  return (
    <div className="page form-page">
      <GhostWord word={joined ? 'On it' : 'The list'} />
      <LateScatter beans={BEANS} />
      <PageHeading>Join the list</PageHeading>
      {joined ? (
        <Confirmation title="You are on the list" honesty={HONESTY}>
          <p>
            Thank you. Opening news is posted here, in <Link to="/journal">the Journal</Link>.
          </p>
        </Confirmation>
      ) : (
        <>
          <p className="page-lede">
            Leave your email address and it goes on the list. We never send email: there is no mail service behind this site.
            Opening news is posted here, in <Link to="/journal">the Journal</Link>.
          </p>
          <form className="form" noValidate onSubmit={submit}>
            <Field
              label="Email address"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setFields({})
                changed()
              }}
              error={fields.email}
            />
            <div className="form-actions">
              <Button type="submit" loading={sending}>
                Join the list
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
