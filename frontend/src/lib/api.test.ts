import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionUnavailable } from '../auth/session'
import { mockApi, reply } from '../test/api'
import { SAM, SAM_TOKEN, fakeSession, tokenFor } from '../test/session'
import {
  ApiError,
  COULDNT_LOAD,
  COULDNT_SAVE,
  SIGN_IN_AGAIN,
  api,
  connectSession,
  loadErrorMessage,
  saveErrorMessage,
  type SessionLink,
} from './api'

afterEach(() => {
  vi.unstubAllGlobals()
})

const SIGNED_OUT = reply(401, { errors: { sign_in: SIGN_IN_AGAIN } })

/** A session that gives `token`, and renews it to `renewed` (or can't). */
function connect(token: string | null, renewed: string | null = null) {
  const link = {
    token: vi.fn(async (): Promise<string | null> => token),
    renew: vi.fn(async (refused: string): Promise<string | null> => refused && renewed),
    sessionEnded: vi.fn<(refused: string | null) => void>(),
  } satisfies SessionLink
  connectSession(link)
  return link
}

/** The token each request carried. */
const tokensSent = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.map(([, init]) => (init as RequestInit).headers)

/** The error a request fails with. */
async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  if (!(error instanceof ApiError)) throw new Error('Expected the request to fail with an ApiError')
  return error
}

describe('api requests', () => {
  it('gets JSON from the backend under /api', async () => {
    const fetchMock = mockApi({ 'GET /deals': [{ id: 1 }] })

    await expect(api.get('/deals')).resolves.toEqual([{ id: 1 }])
    expect(fetchMock).toHaveBeenCalledWith('/api/deals', {
      method: 'GET',
      headers: {},
      body: undefined,
    })
  })

  it("sends the session's token", async () => {
    connect('nina-token')
    const fetchMock = mockApi({ 'GET /deals': [], 'POST /deals': { id: 7 } })

    await api.get('/deals')
    await api.post('/deals', { name: 'Pilot' })
    expect(tokensSent(fetchMock)).toEqual([
      { Authorization: 'Bearer nina-token' },
      { Authorization: 'Bearer nina-token', 'Content-Type': 'application/json' },
    ])
  })

  it('sends a body as JSON with post and patch', async () => {
    const fetchMock = mockApi({
      'POST /deals': { id: 7, name: 'Pilot' },
      'PATCH /deals/7': { id: 7, name: 'Pilot', value: 5 },
    })

    await expect(api.post('/deals', { name: 'Pilot' })).resolves.toEqual({ id: 7, name: 'Pilot' })
    await expect(api.patch('/deals/7', { value: 5 })).resolves.toEqual({
      id: 7,
      name: 'Pilot',
      value: 5,
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/deals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Pilot' }),
    })
  })

  it('deletes without a body', async () => {
    mockApi({ 'DELETE /deals/3': { kind: 'deal', id: 3 } })

    await expect(api.delete('/deals/3')).resolves.toEqual({ kind: 'deal', id: 3 })
  })
})

describe('api errors', () => {
  it('says it couldn’t load when the backend can’t be reached on a GET', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await failure(api.get('/deals'))
    expect(error.status).toBe(0)
    expect(error.message).toBe(COULDNT_LOAD)
  })

  it('says it couldn’t save when the backend can’t be reached on a change', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await failure(api.post('/deals', {}))
    expect(error.message).toBe(COULDNT_SAVE)
  })

  it('passes on the field errors of a 422', async () => {
    mockApi({ 'POST /contacts': reply(422, { errors: { email: 'Enter a valid email address' } }) })

    const error = await failure(api.post('/contacts', {}))
    expect(error.status).toBe(422)
    expect(error.message).toBe('Some fields need attention.')
    expect(error.fieldErrors).toEqual({ email: 'Enter a valid email address' })
  })

  it('treats a 422 without field errors as a failed save', async () => {
    mockApi({ 'POST /contacts': reply(422, { detail: 'Unprocessable' }) })

    const error = await failure(api.post('/contacts', {}))
    expect(error.status).toBe(422)
    expect(error.message).toBe(COULDNT_SAVE)
    expect(error.fieldErrors).toEqual({})
  })

  it('passes on the backend’s message for a 404 or a 409', async () => {
    mockApi({
      'GET /deals/9': reply(404, { detail: 'Deal not found' }),
      'DELETE /deals/3': reply(409, { detail: 'This deal has changed' }),
    })

    const notFound = await failure(api.get('/deals/9'))
    expect(notFound.message).toBe('Deal not found')
    expect(notFound.isNotFound).toBe(true)

    const conflict = await failure(api.delete('/deals/3'))
    expect(conflict.status).toBe(409)
    expect(conflict.message).toBe('This deal has changed')
    expect(conflict.isNotFound).toBe(false)
  })

  it('uses the general message for a 404 without a message', async () => {
    mockApi({ 'GET /deals/9': reply(404, {}) })

    const error = await failure(api.get('/deals/9'))
    expect(error.status).toBe(404)
    expect(error.message).toBe(COULDNT_LOAD)
  })

  it('uses the general message for any other status', async () => {
    mockApi({ 'PATCH /deals/3': reply(500, { detail: 'Internal Server Error' }) })

    const error = await failure(api.patch('/deals/3', {}))
    expect(error.status).toBe(500)
    expect(error.message).toBe(COULDNT_SAVE)
  })

  it('copes with an error reply that isn’t JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<h1>Bad Gateway</h1>', { status: 502 })),
    )

    const error = await failure(api.get('/deals'))
    expect(error.status).toBe(502)
    expect(error.message).toBe(COULDNT_LOAD)
  })
})

describe('a refused session', () => {
  it('ends the session, and is never "Couldn\'t save"', async () => {
    const session = connect('old-token')
    mockApi({ 'POST /deals': SIGNED_OUT })

    const error = await failure(api.post('/deals', {}))
    expect(error.status).toBe(401)
    expect(error.isSignedOut).toBe(true)
    expect(error.message).toBe(SIGN_IN_AGAIN)
    expect(saveErrorMessage(error)).not.toBe(COULDNT_SAVE)
    expect(loadErrorMessage(error)).not.toBe(COULDNT_LOAD)
    expect(session.sessionEnded).toHaveBeenCalledExactlyOnceWith('old-token')
  })

  it('renews the token (Supabase mode) and sends the request once more', async () => {
    const session = connect('old-token', 'new-token')
    const fetchMock = mockApi({
      'GET /deals': () => (fetchMock.mock.calls.length === 1 ? SIGNED_OUT : [{ id: 1 }]),
    })

    await expect(api.get('/deals')).resolves.toEqual([{ id: 1 }])
    expect(tokensSent(fetchMock)).toEqual([
      { Authorization: 'Bearer old-token' },
      { Authorization: 'Bearer new-token' },
    ])
    expect(session.sessionEnded).not.toHaveBeenCalled()
  })

  it('tries only once more, then ends the session', async () => {
    const session = connect('old-token', 'new-token')
    const fetchMock = mockApi({ 'PATCH /deals/3': SIGNED_OUT })

    expect((await failure(api.patch('/deals/3', {}))).status).toBe(401)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    // Both name the token the request went with, so the session can tell whose request it was.
    expect(session.renew).toHaveBeenCalledExactlyOnceWith('old-token')
    expect(session.sessionEnded).toHaveBeenCalledExactlyOnceWith('old-token')
  })

  it("doesn't send the request again when the token can't be renewed", async () => {
    const session = connect('local-token')
    const fetchMock = mockApi({ 'GET /deals': SIGNED_OUT })

    await failure(api.get('/deals'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(session.sessionEnded).toHaveBeenCalledTimes(1)
  })

  it('renews nothing for a request sent without a token', async () => {
    const session = connect(null, 'new-token')
    const fetchMock = mockApi({ 'GET /deals': SIGNED_OUT })

    await failure(api.get('/deals'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(session.renew).not.toHaveBeenCalled()
    expect(session.sessionEnded).toHaveBeenCalledExactlyOnceWith(null)
  })

  it('never sends a refused request again as someone who signed in after it was sent', async () => {
    const { session, backend } = fakeSession({ renew: async () => tokenFor(SAM, 1) })
    connectSession(session)
    let answer!: (response: Response) => void
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)))
    vi.stubGlobal('fetch', fetchMock)

    const saving = failure(api.patch('/organizations/1', { notes: "Nina's notes" }))
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    backend.emit(SAM_TOKEN) // Sam signs in in another tab before Nina's save is answered.
    answer(new Response(JSON.stringify(SIGNED_OUT.body), { status: 401 }))

    expect((await saving).status).toBe(401)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(session.getState()).toEqual({ status: 'signedIn', token: SAM_TOKEN })
  })
})

describe("Supabase Auth can't be reached for a renewed token", () => {
  it('is a connection problem, and the session carries on', async () => {
    const session = connect(null)
    session.token.mockRejectedValue(new SessionUnavailable())
    const fetchMock = mockApi({})

    const error = await failure(api.post('/deals', {}))
    expect(error.status).toBe(0)
    expect(error.message).toBe(COULDNT_SAVE)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(session.sessionEnded).not.toHaveBeenCalled()
  })
})

describe('error messages', () => {
  it('says a missing record no longer exists when it fails to load', () => {
    expect(loadErrorMessage(new ApiError(404, 'Not found'))).toBe(
      'This record no longer exists. Refresh the page.',
    )
    expect(loadErrorMessage(new ApiError(500, COULDNT_LOAD))).toBe(COULDNT_LOAD)
    expect(loadErrorMessage(new Error('boom'))).toBe(COULDNT_LOAD)
  })

  it('explains a failed save', () => {
    expect(saveErrorMessage(new ApiError(409, 'This deal has changed'))).toBe(
      'This deal has changed',
    )
    expect(saveErrorMessage(new ApiError(404, 'Not found'))).toBe(
      'This record no longer exists. Refresh the page.',
    )
    expect(saveErrorMessage(new ApiError(0, COULDNT_SAVE))).toBe(COULDNT_SAVE)
    expect(saveErrorMessage('nope')).toBe(COULDNT_SAVE)
  })
})
