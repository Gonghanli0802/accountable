import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError, saveErrorMessage } from '../../lib/api'

/** Show the backend's field errors under their fields, or the "Couldn't save" message for the form. */
export function showServerErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>, fields: string[]) {
  if (error instanceof ApiError && error.status === 422) {
    let shown = false
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      if (fields.includes(field)) {
        setError(field as Path<T>, { type: 'server', message }, { shouldFocus: !shown })
        shown = true
      }
    }
    if (shown) return
  }
  setError('root.server' as Path<T>, { type: 'server', message: saveErrorMessage(error) })
}
