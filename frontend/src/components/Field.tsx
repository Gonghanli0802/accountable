import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'

type Props = {
  id: string
  label: string
  optional?: boolean
  error?: string
  children: ReactElement<Record<string, unknown>>
  hint?: ReactNode
}

/** A label, an input and its error. The input gets the id, aria-invalid and aria-describedby. */
export function Field({ id, label, optional, error, children, hint }: Props) {
  const errorId = `${id}-error`
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? errorId : undefined,
        invalid: typeof children.type === 'string' ? undefined : Boolean(error),
      })
    : children
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="optional"> (optional)</span>}
      </label>
      {control}
      {hint}
      {error && (
        <span className="field-error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}
