/** A small fetch wrapper for the backend's JSON API. Every request carries the session's token. */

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

  /** The backend refused the session: the sign-in screen takes the page's place, so say nothing. */
  get isSignedOut() {
    return this.status === 401
  }
}

export const SIGN_IN_AGAIN = 'Sign in to continue'

/**
 * What the API client needs from the session. A refusal names the token the request carried, so it
 * only ever renews, resends or ends the session of the person who sent it.
 */
export type SessionLink = {
  /** The token to send, or a throw when Supabase Auth can't be reached to renew it. */
  token(): Promise<string | null>
  /** A renewed token for whoever `refused` was given to, or null when it can't be renewed. */
  renew(refused: string): Promise<string | null>
  sessionEnded(refused: string | null): void
}

let session: SessionLink | null = null

export function connectSession(link: SessionLink | null) {
  session = link
}

function send(method: string, path: string, body: unknown, token: string | null) {
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/**
 * Send a request with the session's token. A 401 means the backend did nothing, so it's safe to
 * renew the token (Supabase mode) and send it once more. If that fails too, the session has ended.
 */
async function sendSignedIn(method: string, path: string, body: unknown): Promise<Response> {
  const sent = (await session?.token()) ?? null
  let response = await send(method, path, body, sent)
  if (response.status !== 401) return response
  const renewed = sent ? await session?.renew(sent) : null
  if (renewed) response = await send(method, path, body, renewed)
  if (response.status === 401) session?.sessionEnded(sent)
  return response
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const failed = method === 'GET' ? COULDNT_LOAD : COULDNT_SAVE
  let response: Response
  try {
    response = await sendSignedIn(method, path, body)
  } catch {
    // The backend, or Supabase Auth for a renewed token, can't be reached.
    throw new ApiError(0, failed)
  }
  if (response.ok) return (await response.json()) as T
  if (response.status === 401) throw new ApiError(401, SIGN_IN_AGAIN)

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
  if (error instanceof ApiError && error.isSignedOut) return SIGN_IN_AGAIN
  if (error instanceof ApiError && error.status === 404)
    return 'This record no longer exists. Refresh the page.'
  return COULDNT_LOAD
}

/** The message to show for a failed save. */
export function saveErrorMessage(error: unknown): string {
  if (error instanceof ApiError && (error.status === 409 || error.isSignedOut)) return error.message
  if (error instanceof ApiError && error.status === 404)
    return 'This record no longer exists. Refresh the page.'
  return COULDNT_SAVE
}
