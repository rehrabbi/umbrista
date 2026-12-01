import { useId, type SelectHTMLAttributes } from 'react'
import './Field.css'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label: string
  hint?: string
  /** An error message in plain words: what went wrong and how to fix it. */
  error?: string
  options: readonly SelectOption[]
  /** A first, empty choice ("Choose a time"), for a field with no sensible default. */
  placeholder?: string
}

/** A labelled native select, with the same hint and error as Field. */
export function SelectField({ label, hint, error, options, placeholder, id: givenId, className, ...rest }: SelectFieldProps) {
  const generated = useId()
  const id = givenId ?? generated
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={['field', className].filter(Boolean).join(' ')}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {hint ? (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      <select {...rest} id={id} className="field-control" aria-invalid={error ? true : undefined} aria-describedby={describedBy}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  )
}
