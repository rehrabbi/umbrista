import { useCallback, useRef, useState } from 'react'
import { dismissToast, toast } from '../ui/toast-store'
import { ApiError, newKey, post } from './client'

/*
 * A form's sending: one request at a time (a second click while one is out does nothing), one
 * Idempotency-Key for the same details however often they are resent, and a new key as soon as
 * the details change. A failure keeps the form as it is, marks the fields the server named, and
 * shows an error toast that stays until it is closed or the form is sent again.
 */
export function useSend<T>(path: string) {
  const key = useRef<string | null>(null)
  const inFlight = useRef(false)
  const errorToast = useRef<number | null>(null)
  const [sending, setSending] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})

  /** The details changed: the next send is a new request, with a new key. */
  const changed = useCallback(() => {
    key.current = null
  }, [])

  /** Sends `body`. Returns the reply, or null if it failed or another send is still out. */
  const send = useCallback(
    async (body: unknown): Promise<T | null> => {
      if (inFlight.current) return null
      inFlight.current = true
      setSending(true)
      if (errorToast.current !== null) {
        dismissToast(errorToast.current)
        errorToast.current = null
      }
      key.current ??= newKey()
      try {
        const reply = await post<T>(path, body, key.current)
        key.current = null
        setFields({})
        return reply
      } catch (error) {
        const failure =
          error instanceof ApiError
            ? error
            : new ApiError('server', 'Something went wrong. Your details are still here. Please send it again in a moment.')
        setFields(failure.fields)
        errorToast.current = toast(failure.message, { kind: 'error' })
        return null
      } finally {
        inFlight.current = false
        setSending(false)
      }
    },
    [path],
  )

  return { send, sending, fields, setFields, changed }
}
