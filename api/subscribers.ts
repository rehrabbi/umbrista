import { SubscriberInput } from '../shared/schemas.js'
import { action, type ActionDeps } from '../server/action.js'
import { addSubscriber } from '../server/repo/subscribers.js'

/**
 * POST /api/subscribers: puts an email address on the list. 201 `{}` whether the address is new
 * or already there, so the reply never says who is on the list. No email is ever sent: there is no
 * mail service. At most 5 a visitor an hour.
 */
export function subscribers(deps?: ActionDeps) {
  return action<SubscriberInput, string>(
    {
      scope: 'subscribers',
      perHour: 5,
      schema: SubscriberInput,
      check: (input) => ({ ok: true, value: input.email }),
      async create(client, email) {
        await addSubscriber(client, email)
        return {}
      },
    },
    deps,
  )
}

export default subscribers()
