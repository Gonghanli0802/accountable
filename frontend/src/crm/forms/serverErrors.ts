import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError, saveErrorMessage } from '../../lib/api'

/** For a 422 on a field the form doesn't show, such as the deal an activity is logged on. */
export const OUT_OF_DATE =
  'Something this links to has changed or been deleted. Refresh the page and try again.'

/** Show the backend's field errors under their fields, or a message for the whole form. */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: string[],
) {
  if (error instanceof ApiError && error.status === 422) {
    let shown = false
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      if (fields.includes(field)) {
        setError(field as Path<T>, { type: 'server', message }, { shouldFocus: !shown })
        shown = true
      }
    }
    if (shown) return
    if (Object.keys(error.fieldErrors).length > 0) {
      setError('root.server' as Path<T>, { type: 'server', message: OUT_OF_DATE })
      return
    }
  }
  setError('root.server' as Path<T>, { type: 'server', message: saveErrorMessage(error) })
}
