/** A small fetch wrapper for the backend's JSON API. */

export const COULDNT_SAVE = "Couldn't save. Check that Accountable is running and try again."
export const COULDNT_LOAD = "Couldn't load. Check that Accountable is running and try again."

export type FieldErrors = Record<string, string>

export class ApiError extends Error {
  readonly status: number
  /** For a 422: a message for each field, written for people. */
  readonly fieldErrors: FieldErrors

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }

  get isNotFound() {
    return this.status === 404
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const failed = method === 'GET' ? COULDNT_LOAD : COULDNT_SAVE
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    // The backend can't be reached.
    throw new ApiError(0, failed)
  }
  if (response.ok) return (await response.json()) as T

  const data = await response.json().catch(() => ({}))
  if (response.status === 422 && data && typeof data.errors === 'object') {
    throw new ApiError(422, 'Some fields need attention.', data.errors as FieldErrors)
  }
  if ((response.status === 404 || response.status === 409) && typeof data?.detail === 'string') {
    throw new ApiError(response.status, data.detail)
  }
  throw new ApiError(response.status, failed)
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
}

/** The message to show for a failed load. */
export function loadErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 404)
    return 'This record no longer exists. Refresh the page.'
  return COULDNT_LOAD
}

/** The message to show for a failed save. */
export function saveErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) return error.message
  if (error instanceof ApiError && error.status === 404)
    return 'This record no longer exists. Refresh the page.'
  return COULDNT_SAVE
}
