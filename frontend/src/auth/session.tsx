/**
 * The session: whether someone is signed in on this browser, and their token.
 *
 * It has two back ends with the same shape. Local mode signs in through the backend's own route
 * and keeps the token in local storage. Supabase mode signs in with Supabase Auth through
 * supabase-js, which is loaded only in Supabase mode. Either way other tabs follow along.
 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import { readConfig, type SupabaseConfig } from './config'

export const WRONG_EMAIL_OR_PASSWORD = 'Wrong email or password'
export const TOO_MANY_TRIES = 'Too many tries. Wait a few minutes and try again.'
export const COULDNT_SIGN_IN = "Couldn't sign in. Check your internet connection and try again."

/** A sign-in that failed, with the message to show on the form. */
export class SignInError extends Error {}

/** Supabase Auth couldn't be reached to renew the token. The session may well be fine, so it carries on. */
export class SessionUnavailable extends Error {}

/**
 * Who a token was given to: its `sub`, read without checking the signature (only the backend checks
 * tokens). A token that names nobody stands for itself.
 */
export function personOf(token: string): string {
  const payload = token.split('.')[1]
  try {
    const claims: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    const sub = (claims as { sub?: unknown } | null)?.sub
    if (typeof sub === 'string' && sub) return sub
  } catch {
    // Not a JWT.
  }
  return token
}

export type SessionBackend = {
  /** The session kept from before, when the page opened. */
  initialToken: string | null
  /** The token to send with a request, renewed first when it's close to running out. */
  token(): Promise<string | null>
  /** After the backend refused a token: a renewed one to try once more, or null. */
  renew(): Promise<string | null>
  /** Signs in and keeps the session, or throws a SignInError. */
  signIn(email: string, password: string): Promise<string>
  signOut(): Promise<void>
  /** Follows sign-ins and sign-outs in this tab and the browser's others. */
  onChange(listener: (token: string | null) => void): () => void
}

// ---------- local mode ----------

export const SESSION_KEY = 'accountable-session'

function stored(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY)
  } catch {
    return null
  }
}

function store(token: string | null) {
  try {
    if (token) localStorage.setItem(SESSION_KEY, token)
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Storage refused: the session lasts until the page closes.
  }
}

async function signInLocally(email: string, password: string): Promise<string> {
  let response: Response
  try {
    response = await fetch('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
  } catch {
    throw new SignInError(COULDNT_SIGN_IN)
  }
  if (response.status === 401) throw new SignInError(WRONG_EMAIL_OR_PASSWORD)
  if (!response.ok) throw new SignInError(COULDNT_SIGN_IN)
  return ((await response.json()) as { token: string }).token
}

export function localBackend(): SessionBackend {
  let current = stored()
  const listeners = new Set<(token: string | null) => void>()
  const set = (token: string | null) => {
    current = token
    store(token)
    listeners.forEach((listener) => listener(token))
  }
  return {
    initialToken: current,
    token: async () => current,
    // A local token never runs out, so one the backend refuses can't be renewed.
    renew: async () => null,
    async signIn(email, password) {
      const token = await signInLocally(email, password)
      set(token)
      return token
    },
    async signOut() {
      set(null)
    },
    onChange(listener) {
      listeners.add(listener)
      // Another tab signed in or out. (A null key means another tab cleared all storage.)
      const follow = (event: StorageEvent) => {
        if (event.key !== SESSION_KEY && event.key !== null) return
        current = stored()
        listener(current)
      }
      window.addEventListener('storage', follow)
      return () => {
        listeners.delete(listener)
        window.removeEventListener('storage', follow)
      }
    },
  }
}

// ---------- Supabase mode ----------

type AuthErrorLike = { status?: number; code?: string; name?: string }

/** Supabase Auth couldn't be reached, or failed on its side, rather than refusing. */
const unreachable = (error: AuthErrorLike) =>
  error.name === 'AuthRetryableFetchError' || !error.status || error.status >= 500

/** The form's message for an error from Supabase Auth. */
export function supabaseSignInMessage(error: AuthErrorLike): string {
  if (error.status === 429 || error.code === 'over_request_rate_limit') return TOO_MANY_TRIES
  return unreachable(error) ? COULDNT_SIGN_IN : WRONG_EMAIL_OR_PASSWORD
}

type SessionResult = {
  data: { session: { access_token: string } | null }
  error: AuthErrorLike | null
}

/** The token from supabase-js's answer. Its own failure to reach Supabase isn't the session ending. */
function tokenFrom({ data, error }: SessionResult): string | null {
  if (error && unreachable(error)) throw new SessionUnavailable()
  return data.session?.access_token ?? null
}

export async function supabaseBackend(config: SupabaseConfig): Promise<SessionBackend> {
  const { createClient } = await import('@supabase/supabase-js')
  const { auth } = createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  })
  // getSession renews the token first when it has run out or is about to.
  const token = async () => tokenFrom(await auth.getSession())
  return {
    initialToken: await token().catch(() => null),
    token,
    async renew() {
      const renewed = await auth.refreshSession()
      // Another tab renewed it first, and kept the new token for this one.
      if (renewed.error?.name === 'AuthRefreshDiscardedError') return token()
      return tokenFrom(renewed)
    },
    async signIn(email, password) {
      const result = await auth.signInWithPassword({ email, password }).catch(() => null)
      if (!result) throw new SignInError(COULDNT_SIGN_IN)
      if (result.error || !result.data.session)
        throw new SignInError(supabaseSignInMessage(result.error ?? {}))
      return result.data.session.access_token
    },
    async signOut() {
      // This browser only: other people's and other devices' sessions carry on.
      await auth.signOut({ scope: 'local' })
    },
    onChange(listener) {
      const { data } = auth.onAuthStateChange((_event, session) =>
        listener(session?.access_token ?? null),
      )
      return () => data.subscription.unsubscribe()
    },
  }
}

/** Supabase mode when the page carries Supabase's settings, local mode otherwise. */
export function chooseBackend(config = readConfig()): SessionBackend | Promise<SessionBackend> {
  return config ? supabaseBackend(config) : localBackend()
}

// ---------- the session ----------

/** Why the page is signed out: it opened that way, someone signed out here, or the session ended. */
export type SignedOutBy = 'start' | 'signOut' | 'ended'

export type SessionState =
  | { status: 'starting'; token: null }
  | { status: 'signedOut'; token: null; by: SignedOutBy }
  | { status: 'signedIn'; token: string }

const signedOut = (by: SignedOutBy): SessionState => ({ status: 'signedOut', token: null, by })
const signedIn = (token: string): SessionState => ({ status: 'signedIn', token })

/** Who is signed in, or null for nobody. */
export const personSignedIn = (state: SessionState) =>
  state.status === 'signedIn' ? personOf(state.token) : null

/** The session outside React, so the API client can ask it for the token. */
export class SessionStore {
  private state: SessionState = { status: 'starting', token: null }
  private backend: SessionBackend | null = null
  private readonly listeners = new Set<() => void>()
  private readonly personListeners = new Set<() => void>()

  constructor(source: SessionBackend | Promise<SessionBackend>) {
    if (source instanceof Promise)
      source.then(
        (backend) => this.attach(backend),
        () => this.set(signedOut('start')),
      )
    else this.attach(source)
  }

  private attach(backend: SessionBackend) {
    this.backend = backend
    this.set(backend.initialToken ? signedIn(backend.initialToken) : signedOut('start'))
    backend.onChange((token) => {
      if (token) this.set(signedIn(token))
      else if (this.state.status !== 'signedOut') this.set(signedOut('ended'))
    })
  }

  private set(state: SessionState) {
    if (state.status === this.state.status && state.token === this.state.token) return
    const personChanged = personSignedIn(state) !== personSignedIn(this.state)
    this.state = state
    if (personChanged) this.personListeners.forEach((listener) => listener())
    this.listeners.forEach((listener) => listener())
  }

  /**
   * Calls `listener` each time the person signed in changes, signing out included, before anything
   * shows the change. A renewed token for the same person isn't a change.
   */
  readonly onPersonChange = (listener: () => void) => {
    this.personListeners.add(listener)
    return () => {
      this.personListeners.delete(listener)
    }
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  readonly getState = () => this.state

  /**
   * Whether `token` was given to the person signed in now. A request sent before someone else signed
   * in on this browser must never be sent again as them, or end their session.
   */
  private isCurrent(token: string | null) {
    return (
      token !== null &&
      this.state.status === 'signedIn' &&
      personOf(token) === personOf(this.state.token)
    )
  }

  readonly token = async () => (this.backend ? this.backend.token() : null)

  /** After the backend refused `refused`: a renewed token for the same person, or null. */
  readonly renew = async (refused: string) => {
    if (!this.backend || !this.isCurrent(refused)) return null
    const renewed = await this.backend.renew()
    // Someone else may have signed in while it renewed.
    return renewed && this.isCurrent(refused) && this.isCurrent(renewed) ? renewed : null
  }

  readonly signIn = async (email: string, password: string) => {
    if (!this.backend) throw new SignInError(COULDNT_SIGN_IN)
    this.set(signedIn(await this.backend.signIn(email, password)))
  }

  /** Sign out, chosen in this tab. */
  readonly signOut = async () => {
    this.set(signedOut('signOut'))
    await this.backend?.signOut()
  }

  /**
   * The backend refused `refused` (signed out elsewhere, or removed in Supabase). It ends the session
   * only while that person is the one signed in.
   */
  readonly sessionEnded = (refused: string | null) => {
    if (!this.isCurrent(refused)) return
    this.set(signedOut('ended'))
    void this.backend?.signOut()
  }
}

const SessionContext = createContext<SessionStore | null>(null)

export function SessionProvider({
  session,
  children,
}: {
  session: SessionStore
  children: ReactNode
}) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
}

export function useSession() {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession needs a SessionProvider')
  const state = useSyncExternalStore(session.subscribe, session.getState)
  return {
    ...state,
    signIn: session.signIn,
    signOut: session.signOut,
    onPersonChange: session.onPersonChange,
  }
}
