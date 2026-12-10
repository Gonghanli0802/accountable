// A fake session back end for tests: signed in as a made-up teammate, with no storage or network.
import type { Me } from '../auth/me'
import { SessionStore, SignInError, type SessionBackend } from '../auth/session'

export const NINA: Me = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Nina Hart',
  initials: 'NH',
  email: 'nina@example.com',
  time_zone: null,
}

export const SAM: Me = {
  ...NINA,
  id: '00000000-0000-4000-8000-000000000002',
  name: 'Sam Okoro',
  initials: 'SO',
  email: 'sam@example.com',
}

export type FakeBackend = SessionBackend & {
  /** Another tab signed in (a token) or out (null). */
  emit(token: string | null): void
  signOutCalls: number
}

type Options = {
  token?: string | null
  /** What signing in does: give a token, or throw a SignInError. */
  signIn?: (email: string, password: string) => Promise<string>
  renew?: () => Promise<string | null>
}

export function fakeBackend({
  token = 'nina-token',
  signIn = async () => 'nina-token',
  renew = async () => null,
}: Options = {}): FakeBackend {
  let current = token
  const listeners = new Set<(token: string | null) => void>()
  const backend: FakeBackend = {
    initialToken: token,
    token: async () => current,
    renew,
    async signIn(email, password) {
      current = await signIn(email, password)
      return current
    },
    async signOut() {
      backend.signOutCalls += 1
      current = null
    },
    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    emit(next) {
      current = next
      listeners.forEach((listener) => listener(next))
    },
    signOutCalls: 0,
  }
  return backend
}

export const wrongPassword = async (): Promise<string> => {
  throw new SignInError('Wrong email or password')
}

export function fakeSession(options: Options = {}) {
  const backend = fakeBackend(options)
  return { backend, session: new SessionStore(backend) }
}
