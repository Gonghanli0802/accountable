import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter } from 'react-router'
import { COULDNT_LOAD, api, connectSession } from '../lib/api'
import { now } from '../lib/clock'
import { mockApi, reply, type Routes } from '../test/api'
import { NINA, fakeSession } from '../test/session'
import { Gate } from './Gate'
import { SessionProvider, SessionStore, useSession } from './session'

const SIGNED_OUT = reply(401, { errors: { sign_in: 'Sign in to continue' } })

function DealPage() {
  const deal = useQuery({
    queryKey: ['crm', 'deals', 3],
    queryFn: () => api.get<{ name: string }>('/deals/3'),
  })
  const { signOut } = useSession()
  return (
    <>
      <h1>{deal.data?.name ?? 'Loading deal'}</h1>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </>
  )
}

function renderGate({ route = '/deals/3', token = 'nina-token' as string | null } = {}) {
  const { session, backend } = fakeSession({ token })
  connectSession(session)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: '/', element: <h1>Dashboard</h1> },
      { path: '/deals/:id', element: <DealPage /> },
    ],
    { initialEntries: [route] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider session={session}>
        <Gate router={router} />
      </SessionProvider>
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), router, queryClient, session, backend }
}

const ME = { ...NINA, time_zone: 'Asia/Tokyo' }

function mockBackend(more: Routes = {}) {
  return mockApi({ 'GET /me': ME, 'GET /deals/3': { name: 'Lakeside pilot' }, ...more })
}

async function signInAsNina(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'nina@example.com')
  await user.type(screen.getByLabelText('Password'), 'sample-password{Enter}')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Gate', () => {
  it('shows the sign-in screen at the same address, and asks the API for nothing', async () => {
    const fetchMock = mockBackend()
    const { router } = renderGate({ token: null })
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/deals/3')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("opens that address's page after signing in", async () => {
    mockBackend()
    const { user, router } = renderGate({ token: null })
    await signInAsNina(user)
    expect(await screen.findByRole('heading', { name: 'Lakeside pilot' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/deals/3')
  })

  it("waits for the signed-in person, and gives the team's time zone to the clock", async () => {
    let answer!: (response: Response) => void
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)))
    vi.stubGlobal('fetch', fetchMock)
    renderGate()

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/me', expect.anything()))
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()

    mockBackend()
    await act(async () => answer(new Response(JSON.stringify(ME))))
    expect(await screen.findByRole('heading', { name: 'Lakeside pilot' })).toBeInTheDocument()
    // 04:30 UTC is 13:30 in Tokyo.
    expect(now(new Date('2026-12-11T04:30:00Z')).getHours()).toBe(13)
  })

  it("says so when the signed-in person can't be loaded", async () => {
    mockBackend({ 'GET /me': reply(500) })
    renderGate()
    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
  })

  it('brings the sign-in screen back when the session ends, then opens the same page', async () => {
    let refused = true
    mockBackend({ 'GET /deals/3': () => (refused ? SIGNED_OUT : { name: 'Lakeside pilot' }) })
    const { user, router, backend } = renderGate()

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/deals/3')
    expect(backend.signOutCalls).toBe(1)

    refused = false
    await signInAsNina(user)
    expect(await screen.findByRole('heading', { name: 'Lakeside pilot' })).toBeInTheDocument()
  })

  it('stays blank while the session ends on the request for the person', async () => {
    mockBackend({ 'GET /me': SIGNED_OUT })
    renderGate()
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('leads to / and empties the cache on signing out', async () => {
    mockBackend()
    const { user, router, queryClient } = renderGate()
    await screen.findByRole('heading', { name: 'Lakeside pilot' })

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)

    // Signing in again opens the dashboard.
    await signInAsNina(user)
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('shows nothing while the session is starting', () => {
    const session = new SessionStore(new Promise<never>(() => {}))
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <SessionProvider session={session}>
          <Gate router={createMemoryRouter([{ path: '/', element: <h1>Dashboard</h1> }])} />
        </SessionProvider>
      </QueryClientProvider>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
