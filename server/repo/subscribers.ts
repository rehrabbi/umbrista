import type { Queryable } from '../ratelimit.js'

/**
 * Puts an address on the list, once whatever its case. An address already there is left as it is,
 * and the caller is not told which happened, so the reply never reveals who is on the list.
 */
export async function addSubscriber(client: Queryable, email: string): Promise<void> {
  await client.query(
    `insert into public.subscribers (email) values ($1)
     on conflict ((lower(email))) do nothing`,
    [email],
  )
}
