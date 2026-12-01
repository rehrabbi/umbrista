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

const FOCUSABLE = 'input, select, textarea, button, [tabindex]'

/**
 * Once the page has drawn the messages, moves focus to the first field marked invalid inside
 * `root`. A marked element that cannot take focus itself (the order's list) sends focus to the
 * heading that names it, through its aria-labelledby.
 */
export function focusFirstError(root: HTMLElement): void {
  setTimeout(() => {
    const invalid = root.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (!invalid) return
    const target = invalid.matches(FOCUSABLE) ? invalid : document.getElementById(invalid.getAttribute('aria-labelledby') ?? '')
    target?.focus()
  }, 0)
}
