/*
 * Small pieces the three form pages share.
 */

const NIGHT = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** A café night as the forms name it: "Tonight, Tuesday 1 December", or "Thursday 3 December". */
export function nightLabel(night: string, tonight: string): string {
  const label = NIGHT.format(new Date(`${night}T00:00:00Z`))
  return night === tonight ? `Tonight, ${label}` : label
}

/** `fields` without `field`'s message. */
export function without(fields: Record<string, string>, field: string): Record<string, string> {
  if (!(field in fields)) return fields
  const rest = { ...fields }
  delete rest[field]
  return rest
}

/** Once the page has drawn the messages, moves focus to the first field marked invalid in `form`. */
export function focusFirstError(form: HTMLFormElement): void {
  setTimeout(() => {
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, 0)
}
