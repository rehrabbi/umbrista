import { z } from './zod.js'
import { BEANS, METHODS, MILKS, ROASTS } from './brew.js'
import { MENU } from './menu.js'

/*
 * What the forms send, checked the same way on the page and on the server. Every object is strict
 * (an unknown field is refused, never ignored), every string is trimmed and capped, and every
 * message is a fixed sentence for the field, safe to show and never an echo of the input.
 *
 * Reservations and orders take a phone number and nothing else to reach the visitor (ruling R2);
 * the list sign-up takes only an email address. Orders name what the menu and the bar offer and
 * how many; the server prices them itself, so a price is never accepted from the page.
 */

export const MAX_NAME = 80
/** As the cart and Brew-your-own keep a drink's name. */
export const MAX_BREW_NAME = 60
export const MAX_PARTY = 8
export const MAX_QTY = 20
export const MAX_LINES = 20
/** The longest address SMTP can deliver to. */
export const MAX_EMAIL = 254

const ids = (options: readonly { id: string }[]): [string, ...string[]] => {
  const [first, ...rest] = options.map((option) => option.id)
  if (first === undefined) throw new Error('An option list is empty.')
  return [first, ...rest]
}

/**
 * No control characters (a null byte, a line break, an escape) and no invisible format characters
 * (bidi overrides and isolates, zero-width spaces and joiners, a byte-order mark) in a name, so a
 * name shown on the staff page reads as what is stored.
 */
const PRINTABLE = /^[^\p{Cc}\p{Cf}]*$/u

/** Digits, spaces, +, -, ( and ), 7 to 20 characters, at least 7 of them digits. */
const PHONE = /^[0-9 +\-()]{7,20}$/

const phone = z
  .string({ error: 'Leave a phone number, so we can reach you about it.' })
  .trim()
  .min(1, 'Leave a phone number, so we can reach you about it.')
  .regex(PHONE, 'That phone number does not look right: digits, spaces and + - ( ) only, 7 to 20 of them.')
  .refine((value) => (value.match(/\d/g)?.length ?? 0) >= 7, 'That phone number needs at least 7 digits.')

const name = z
  .string({ error: 'Tell us a name to put it under.' })
  .trim()
  .min(1, 'Tell us a name to put it under.')
  .max(MAX_NAME, `A name of ${MAX_NAME} characters or fewer, please.`)
  .regex(PRINTABLE, 'That name has a character we cannot keep.')

/** A calendar day, YYYY-MM-DD, that exists (no 30 February). */
const night = z
  .string({ error: 'Choose a night.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a night.')
  .refine((value) => {
    const day = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value)
  }, 'Choose a night.')

/** A time of day, HH:MM in café time (00:00 to 23:59). */
const clock = (message: string) => z.string({ error: message }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, message)

const qty = z
  .number({ error: 'Choose how many.' })
  .int('Choose how many.')
  .min(1, 'Choose how many.')
  .max(MAX_QTY, `At most ${MAX_QTY} of one thing.`)

const brew = z.strictObject({
  beans: z.enum(ids(BEANS), { error: 'Choose beans the bar has.' }),
  roast: z.enum(ids(ROASTS) as ['light', 'medium', 'dark'], { error: 'Choose a roast the bar has.' }),
  method: z.enum(ids(METHODS), { error: 'Choose a way the bar makes it.' }),
  milk: z.enum(ids(MILKS), { error: 'Choose a milk the bar has.' }),
  name: z
    .string()
    .trim()
    .max(MAX_BREW_NAME, `A drink's name of ${MAX_BREW_NAME} characters or fewer, please.`)
    .regex(PRINTABLE, 'That name has a character we cannot keep.')
    .optional(),
})

const line = z.discriminatedUnion(
  'kind',
  [
    z.strictObject({
      kind: z.literal('item'),
      id: z.enum(ids(MENU), { error: 'That is not on the menu.' }),
      qty,
    }),
    z.strictObject({ kind: z.literal('custom'), brew, qty }),
  ],
  { error: 'That is not on the menu.' },
)

export const ReservationInput = z.strictObject({
  night,
  time: clock('Choose a time.'),
  party: z
    .number({ error: 'Choose how many of you are coming.' })
    .int('Choose how many of you are coming.')
    .min(1, 'Choose how many of you are coming.')
    .max(MAX_PARTY, `Tables seat up to ${MAX_PARTY}.`),
  name,
  phone,
})
export type ReservationInput = z.output<typeof ReservationInput>

export const OrderInput = z.strictObject({
  pickup: clock('Choose a pickup time.'),
  name,
  phone,
  lines: z
    .array(line, { error: 'Your order is empty.' })
    .min(1, 'Your order is empty.')
    .max(MAX_LINES, `At most ${MAX_LINES} lines in one order.`),
})
export type OrderInput = z.output<typeof OrderInput>

export const SubscriberInput = z.strictObject({
  email: z
    .string({ error: 'Leave an email address.' })
    .trim()
    .min(1, 'Leave an email address.')
    .max(MAX_EMAIL, 'That email address is too long.')
    .pipe(z.email({ error: 'That email address does not look right.' })),
})
export type SubscriberInput = z.output<typeof SubscriberInput>

/**
 * The first message for each field of a failed parse, for the form to show beside it. A problem
 * inside an order line counts as `lines`. Issues with no field (the body is not an object) and
 * unknown fields are left out: their names come from the request, and nothing from the request is
 * ever echoed back.
 */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const issue of error.issues) {
    if (issue.code === 'unrecognized_keys') continue
    const field = issue.path[0]
    if (typeof field !== 'string' || field in fields) continue
    fields[field] = issue.message
  }
  return fields
}
