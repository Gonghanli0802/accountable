import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockApi, reply } from '../test/api'
import { NINA, NINA_TOKEN, SAM_TOKEN, fakeBackend, tokenFor } from '../test/session'
import {
  COULDNT_SIGN_IN,
  SESSION_KEY,
  SessionProvider,
  SessionStore,
  SessionUnavailable,
  SignInError,
  TOO_MANY_TRIES,
  WRONG_EMAIL_OR_PASSWORD,
  chooseBackend,
  localBackend,
  personOf,
  supabaseBackend,
  supabaseSignInMessage,
  useSession,
} from './session'

// A stand-in for supabase-js. `loads` counts how often the session loaded it.
const supabase = vi.hoisted(() => ({
  loads: 0,
  auth: {
    getSession: vi.fn(),
    refreshSession: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChange: vi.fn(),
  },
  createClient: vi.fn(),
}))

vi.mock('@supabase/supabase-js', () => {
  supabase.loads += 1
  return { createClient: supabase.createClient }
})

const CONFIG = {
  supabaseUrl: 'https://team.supabase.co',
  supabasePublishableKey: 'sb_publishable_x',
}

/** A promise that the test settles by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => ((resolve = yes), (reject = no)))
  return { promise, resolve, reject }
}

/** The message a sign-in fails with. */
async function signInFailure(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  if (!(error instanceof SignInError)) throw new Error('Expected the sign-in to fail')
  return error.message
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('local mode', () => {
  it('signs in through the backend, keeps the token, and signing out removes it', async () => {
    const fetchMock = mockApi({ 'POST /auth/sign-in': { token: 'nina-token' } })
    const backend = localBackend()
    expect(backend.initialToken).toBeNull()

    await expect(backend.signIn('nina@example.com', 'sample-password')).resolves.toBe('nina-token')
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nina@example.com', password: 'sample-password' }),
    })
    expect(localStorage.getItem(SESSION_KEY)).toBe('nina-token')
    await expect(backend.token()).resolves.toBe('nina-token')
    // A local token never runs out, so a refused one can't be renewed.
    await expect(backend.renew()).resolves.toBeNull()

    await backend.signOut()
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
    await expect(backend.token()).resolves.toBeNull()
  })

  it('starts signed in with the token kept from before', () => {
    localStorage.setItem(SESSION_KEY, 'kept-token')
    expect(localBackend().initialToken).toBe('kept-token')
  })

  it('turns failures into the messages on the form', async () => {
    mockApi({ 'POST /auth/sign-in': reply(401, { errors: { email: WRONG_EMAIL_OR_PASSWORD } }) })
    expect(await signInFailure(localBackend().signIn('nina@example.com', 'nope'))).toBe(
      WRONG_EMAIL_OR_PASSWORD,
    )

    mockApi({ 'POST /auth/sign-in': reply(500) })
    expect(await signInFailure(localBackend().signIn('nina@example.com', 'x'))).toBe(
      COULDNT_SIGN_IN,
    )

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    expect(await signInFailure(localBackend().signIn('nina@example.com', 'x'))).toBe(
      COULDNT_SIGN_IN,
    )
  })

  it("follows another tab's sign-in and sign-out", () => {
    const backend = localBackend()
    const listener = vi.fn()
    const stop = backend.onChange(listener)

    localStorage.setItem(SESSION_KEY, 'other-tab-token')
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }))
    expect(listener).toHaveBeenLastCalledWith('other-tab-token')

    window.dispatchEvent(new StorageEvent('storage', { key: 'accountable-theme' }))
    expect(listener).toHaveBeenCalledTimes(1)

    localStorage.clear()
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(listener).toHaveBeenLastCalledWith(null)

    stop()
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }))
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('tells its own listeners about a sign-in in this tab', async () => {
    mockApi({ 'POST /auth/sign-in': { token: 'nina-token' } })
    const backend = localBackend()
    const listener = vi.fn()
    backend.onChange(listener)
    await backend.signIn('nina@example.com', 'sample-password')
    expect(listener).toHaveBeenCalledWith('nina-token')
  })

  it('keeps the session for the page alone when the browser refuses storage', async () => {
    mockApi({ 'POST /auth/sign-in': { token: 'nina-token' } })
    const refuse = () => {
      throw new DOMException('Storage is off', 'SecurityError')
    }
    const spies = [
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse),
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse),
    ]
    const backend = localBackend()
    expect(backend.initialToken).toBeNull()
    await backend.signIn('nina@example.com', 'sample-password')
    await expect(backend.token()).resolves.toBe('nina-token')
    spies.forEach((spy) => spy.mockRestore())
  })

  it('never loads supabase-js', () => {
    expect(chooseBackend(null)).not.toBeInstanceOf(Promise)
    expect(supabase.loads).toBe(0)
  })
})

describe('Supabase mode', () => {
  beforeEach(() => {
    Object.values(supabase.auth).forEach((mock) => mock.mockReset())
    supabase.createClient.mockReset().mockReturnValue({ auth: supabase.auth })
    supabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null })
    supabase.auth.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    })
  })

  it("loads supabase-js with the page's settings, and starts with the session kept from before", async () => {
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { access_token: 'kept-token' } },
      error: null,
    })
    const backend = await chooseBackend(CONFIG)
    expect(supabase.createClient).toHaveBeenCalledWith(
      CONFIG.supabaseUrl,
      CONFIG.supabasePublishableKey,
      expect.objectContaining({ auth: expect.objectContaining({ autoRefreshToken: true }) }),
    )
    expect(backend.initialToken).toBe('kept-token')
    // getSession renews a token that's about to run out before giving it.
    await expect(backend.token()).resolves.toBe('kept-token')
  })

  it('signs in with the email and password', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: 'supabase-token' } },
      error: null,
    })
    const backend = await supabaseBackend(CONFIG)
    await expect(backend.signIn('nina@ourteam.com', 'her password')).resolves.toBe('supabase-token')
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'nina@ourteam.com',
      password: 'her password',
    })
  })

  it.each([
    [{ status: 400, code: 'invalid_credentials', name: 'AuthApiError' }, WRONG_EMAIL_OR_PASSWORD],
    [{ status: 400, code: 'email_not_confirmed', name: 'AuthApiError' }, WRONG_EMAIL_OR_PASSWORD],
    [{ status: 429, code: 'over_request_rate_limit', name: 'AuthApiError' }, TOO_MANY_TRIES],
    [{ status: 0, name: 'AuthRetryableFetchError' }, COULDNT_SIGN_IN],
    [{ status: 503, name: 'AuthApiError' }, COULDNT_SIGN_IN],
  ])('turns the error %o into "%s"', async (error, message) => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { session: null, user: null },
      error,
    })
    const backend = await supabaseBackend(CONFIG)
    expect(await signInFailure(backend.signIn('nina@ourteam.com', 'x'))).toBe(message)
  })

  it("can't sign in when supabase-js itself fails", async () => {
    supabase.auth.signInWithPassword.mockRejectedValue(new TypeError('Failed to fetch'))
    const backend = await supabaseBackend(CONFIG)
    expect(await signInFailure(backend.signIn('nina@ourteam.com', 'x'))).toBe(COULDNT_SIGN_IN)
  })

  it('renews a refused token, or gives none when it cannot', async () => {
    const backend = await supabaseBackend(CONFIG)
    supabase.auth.refreshSession.mockResolvedValueOnce({
      data: { session: { access_token: 'renewed-token' } },
      error: null,
    })
    await expect(backend.renew()).resolves.toBe('renewed-token')
    supabase.auth.refreshSession.mockResolvedValueOnce({
      data: { session: null },
      error: { status: 400, name: 'AuthApiError' },
    })
    await expect(backend.renew()).resolves.toBeNull()
  })

  it('takes the token another tab renewed first, rather than ending the session', async () => {
    const backend = await supabaseBackend(CONFIG)
    supabase.auth.refreshSession.mockResolvedValueOnce({
      data: { session: null },
      error: { status: 409, name: 'AuthRefreshDiscardedError' },
    })
    supabase.auth.getSession.mockResolvedValueOnce({
      data: { session: { access_token: 'other-tab-renewed' } },
      error: null,
    })
    await expect(backend.renew()).resolves.toBe('other-tab-renewed')
  })

  it("keeps the session when Supabase Auth can't be reached to renew it", async () => {
    const backend = await supabaseBackend(CONFIG)
    const unreachable = {
      data: { session: null },
      error: { status: 0, name: 'AuthRetryableFetchError' },
    }
    supabase.auth.getSession.mockResolvedValueOnce(unreachable)
    await expect(backend.token()).rejects.toBeInstanceOf(SessionUnavailable)
    supabase.auth.refreshSession.mockResolvedValueOnce({
      ...unreachable,
      error: { status: 503, name: 'AuthApiError' },
    })
    await expect(backend.renew()).rejects.toBeInstanceOf(SessionUnavailable)
    // A refresh Supabase refused means the session is over.
    supabase.auth.getSession.mockResolvedValueOnce({
      data: { session: null },
      error: { status: 400, name: 'AuthApiError' },
    })
    await expect(backend.token()).resolves.toBeNull()
  })

  it("starts signed out when Supabase Auth can't be reached to renew the kept session", async () => {
    supabase.auth.getSession.mockResolvedValue({
      data: { session: null },
      error: { status: 0, name: 'AuthRetryableFetchError' },
    })
    const backend = await supabaseBackend(CONFIG)
    expect(backend.initialToken).toBeNull()
  })

  it("signs out of this browser only, and follows Supabase's sign-ins and sign-outs", async () => {
    const backend = await supabaseBackend(CONFIG)
    await backend.signOut()
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })

    const listener = vi.fn()
    const stop = backend.onChange(listener)
    const follow = supabase.auth.onAuthStateChange.mock.calls[0][0]
    follow('SIGNED_IN', { access_token: 'other-tab-token' })
    follow('SIGNED_OUT', null)
    expect(listener.mock.calls).toEqual([['other-tab-token'], [null]])
    stop()
    const { unsubscribe } = supabase.auth.onAuthStateChange.mock.results[0].value.data.subscription
    expect(unsubscribe).toHaveBeenCalled()
  })

  it('gives "Wrong email or password" for an error with no details', () => {
    expect(supabaseSignInMessage({ status: 422 })).toBe(WRONG_EMAIL_OR_PASSWORD)
    expect(supabaseSignInMessage({})).toBe(COULDNT_SIGN_IN)
  })
})

describe('the session', () => {
  it('is starting until its back end is ready, then signed out without a token', async () => {
    const loading = deferred<ReturnType<typeof fakeBackend>>()
    const session = new SessionStore(loading.promise)
    expect(session.getState().status).toBe('starting')
    await expect(session.token()).resolves.toBeNull()
    await expect(session.renew(NINA_TOKEN)).resolves.toBeNull()
    expect(await signInFailure(session.signIn('a@b.c', 'x'))).toBe(COULDNT_SIGN_IN)

    await act(async () => loading.resolve(fakeBackend({ token: null })))
    expect(session.getState()).toEqual({ status: 'signedOut', token: null, by: 'start' })
  })

  it("is signed out when the back end can't load", async () => {
    const loading = deferred<ReturnType<typeof fakeBackend>>()
    const session = new SessionStore(loading.promise)
    await act(async () => loading.reject(new Error('offline')))
    expect(session.getState().status).toBe('signedOut')
  })

  it('signs in, ends, and follows other tabs', async () => {
    const renewed = tokenFor(NINA, 1)
    const backend = fakeBackend({ token: null, renew: async () => renewed })
    const session = new SessionStore(backend)
    const changes = vi.fn()
    session.subscribe(changes)

    await session.signIn('nina@example.com', 'sample-password')
    expect(session.getState()).toEqual({ status: 'signedIn', token: NINA_TOKEN })
    await expect(session.token()).resolves.toBe(NINA_TOKEN)
    await expect(session.renew(NINA_TOKEN)).resolves.toBe(renewed)

    session.sessionEnded(NINA_TOKEN)
    expect(session.getState()).toEqual({ status: 'signedOut', token: null, by: 'ended' })
    expect(backend.signOutCalls).toBe(1)
    // Ending again changes nothing.
    session.sessionEnded(NINA_TOKEN)
    expect(backend.signOutCalls).toBe(1)

    backend.emit(SAM_TOKEN)
    expect(session.getState()).toEqual({ status: 'signedIn', token: SAM_TOKEN })
    backend.emit(null)
    expect(session.getState()).toEqual({ status: 'signedOut', token: null, by: 'ended' })
    // Signed out already, another tab's sign-out changes nothing.
    backend.emit(null)
    expect(changes).toHaveBeenCalledTimes(4)
  })

  it('never renews, or ends, the session of someone who signed in after the request was sent', async () => {
    const renew = vi.fn(async () => tokenFor(NINA, 1))
    const backend = fakeBackend({ renew })
    const session = new SessionStore(backend)
    backend.emit(SAM_TOKEN) // Sam signs in in another tab while Nina's request is on its way.

    await expect(session.renew(NINA_TOKEN)).resolves.toBeNull()
    expect(renew).not.toHaveBeenCalled()
    session.sessionEnded(NINA_TOKEN)
    session.sessionEnded(null)
    expect(session.getState()).toEqual({ status: 'signedIn', token: SAM_TOKEN })
    expect(backend.signOutCalls).toBe(0)
  })

  it('drops a renewed token when someone else signed in while it was renewed', async () => {
    const backend = fakeBackend({
      renew: async () => {
        backend.emit(SAM_TOKEN)
        return tokenFor(NINA, 1)
      },
    })
    const session = new SessionStore(backend)
    await expect(session.renew(NINA_TOKEN)).resolves.toBeNull()
  })

  it('signs out when chosen in this tab', async () => {
    const backend = fakeBackend()
    const session = new SessionStore(backend)
    await session.signOut()
    expect(session.getState()).toEqual({ status: 'signedOut', token: null, by: 'signOut' })
    expect(backend.signOutCalls).toBe(1)
  })

  it('is given to components through useSession', async () => {
    const session = new SessionStore(fakeBackend())
    function Status() {
      const { status, token } = useSession()
      return <p>{`${status} ${token}`}</p>
    }
    render(
      <SessionProvider session={session}>
        <Status />
      </SessionProvider>,
    )
    expect(screen.getByText(`signedIn ${NINA_TOKEN}`)).toBeInTheDocument()
    await act(() => session.signOut())
    expect(screen.getByText('signedOut null')).toBeInTheDocument()
  })

  it("reads a token's person without checking it, and a token naming nobody stands for itself", () => {
    expect(personOf(NINA_TOKEN)).toBe(NINA.id)
    expect(personOf(tokenFor(NINA, 1))).toBe(NINA.id)
    expect(personOf('nina-token')).toBe('nina-token')
    expect(personOf('a.bm90IGpzb24.c')).toBe('a.bm90IGpzb24.c')
    expect(personOf('a.bnVsbA.c')).toBe('a.bnVsbA.c') // "null"
  })

  it('needs a SessionProvider', () => {
    function Orphan() {
      useSession()
      return null
    }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Orphan />)).toThrow('useSession needs a SessionProvider')
    vi.mocked(console.error).mockRestore()
  })
})
