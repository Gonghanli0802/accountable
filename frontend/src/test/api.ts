// A fake backend for tests: answers fetch calls to /api from a table of replies.
import { vi } from 'vitest'

type Reply = { status?: number; body?: unknown }
/** A reply, or a function that works one out from the request's body. */
type Handler = unknown | ((body: unknown) => unknown)
/** Keyed by method and path, such as `GET /deals` or `POST /deals/3/move`. */
export type Routes = Record<string, Handler>

/** The reply for a failed request: `reply(422, { errors: { name: 'Enter a name' } })`. */
export function reply(status: number, body: unknown = {}): Reply & { __reply: true } {
  return { status, body, __reply: true }
}

function isReply(value: unknown): value is Reply & { __reply: true } {
  return typeof value === 'object' && value !== null && '__reply' in value
}

/**
 * Replaces fetch. Each call to /api is answered from `routes`; anything else fails the test.
 * Returns the mock, so a test can check which requests were sent.
 */
export function mockApi(routes: Routes) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost')
    const method = init?.method ?? 'GET'
    const key = `${method} ${url.pathname.replace(/^\/api/, '')}${url.search}`
    if (!(key in routes)) throw new Error(`No fake reply for ${key}`)
    const handler = routes[key]
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    const value = typeof handler === 'function' ? handler(body) : handler
    const { status, body: data } = isReply(value) ? value : { status: 200, body: value }
    return new Response(JSON.stringify(data ?? {}), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
