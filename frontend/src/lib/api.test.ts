import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, reply } from '../test/api'
import {
  ApiError,
  COULDNT_LOAD,
  COULDNT_SAVE,
  api,
  loadErrorMessage,
  saveErrorMessage,
} from './api'

afterEach(() => {
  vi.unstubAllGlobals()
})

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
      headers: undefined,
      body: undefined,
    })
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
