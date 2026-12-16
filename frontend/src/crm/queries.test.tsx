import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query'
import { act, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Toaster, toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { mockApi, reply } from '../test/api'
import {
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useDeletePreview,
  useDeleteRecord,
  useForgetRecord,
  useMoveDeal,
  useOrganization,
  useOrganizations,
  useSaveActivity,
  useSaveContact,
  useSaveDeal,
  useSaveOrganization,
  useSetDone,
  useTimeline,
} from './queries'
import type { Deal, RecordKind, StageKey } from './types'

// Sonner shows a new toaster every toast still active, so each test starts with none.
beforeEach(() => {
  toast.dismiss()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

type FetchMock = ReturnType<typeof mockApi>

/** A query client like the app's, without retries, and a wrapper that renders it with the toaster. */
function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster />
      </QueryClientProvider>
    )
  }
  return { queryClient, wrapper }
}

function renderQueryHook<T>(hook: () => T) {
  const { queryClient, wrapper } = setup()
  return { ...renderHook(hook, { wrapper }), queryClient }
}

/** The requests sent so far, as "METHOD /path". */
function sent(fetchMock: FetchMock): string[] {
  return fetchMock.mock.calls.map(
    ([input, init]) => `${init?.method ?? 'GET'} ${String(input).replace(/^\/api/, '')}`,
  )
}

/** The body sent with the first request to `key`. */
function bodySentTo(fetchMock: FetchMock, key: string): unknown {
  const call = fetchMock.mock.calls.find(
    ([input, init]) => `${init?.method ?? 'GET'} ${String(input).replace(/^\/api/, '')}` === key,
  )
  return call?.[1]?.body ? JSON.parse(String(call[1].body)) : undefined
}

/** Holds back every request from now on until it is released, so a test can look at the page while the server is busy. */
function holdRequests(fetchMock: FetchMock) {
  const waiting: (() => void)[] = []
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    await new Promise<void>((resolve) => waiting.push(resolve))
    return fetchMock(input, init)
  })
  return {
    waiting,
    releaseNext: () => waiting.shift()?.(),
  }
}

function deal(id: number, stage: StageKey, position: number, extra: Partial<Deal> = {}): Deal {
  return {
    added_by: null,
    changed_by: null,
    id,
    created_at: '2026-12-01T09:00:00',
    updated_at: '2026-12-01T09:00:00',
    organization_id: null,
    contact_id: null,
    name: `Deal ${id}`,
    stage,
    value: 1000,
    probability: 20,
    close_date: '2026-12-31',
    position,
    lost_at_stage: null,
    organization_name: null,
    contact_name: null,
    contact_organization_id: null,
    contact_organization_name: null,
    ...extra,
  }
}

/** Demo: deals 1 and 2. Pilot & Results: deal 3. */
const BOARD = [
  deal(1, 'demo', 0),
  deal(2, 'demo', 1),
  deal(3, 'pilot_results', 0, { probability: 60 }),
]

function placeOf(deals: Deal[] | undefined, id: number) {
  const found = deals?.find((d) => d.id === id)
  return found && { stage: found.stage, position: found.position, probability: found.probability }
}

describe('list queries', () => {
  it.each([
    ['organizations', useOrganizations, '/organizations'],
    ['contacts', useContacts, '/contacts'],
    ['deals', useDeals, '/deals'],
  ])('fetches the %s', async (_name, useList, path) => {
    const fetchMock = mockApi({ [`GET ${path}`]: [{ id: 1 }] })

    const { result } = renderQueryHook(() => useList())

    await waitFor(() => expect(result.current.data).toEqual([{ id: 1 }]))
    expect(sent(fetchMock)).toEqual([`GET ${path}`])
  })

  it('reports a list that fails to load', async () => {
    mockApi({ 'GET /deals': reply(500) })

    const { result } = renderQueryHook(() => useDeals())

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe('record queries', () => {
  it.each([
    ['organization', useOrganization, '/organizations/4'],
    ['contact', useContact, '/contacts/4'],
    ['deal', useDeal, '/deals/4'],
  ])('fetches one %s', async (_name, useRecord, path) => {
    const fetchMock = mockApi({ [`GET ${path}`]: { id: 4 } })

    const { result } = renderQueryHook(() => useRecord(4))

    await waitFor(() => expect(result.current.data).toEqual({ id: 4 }))
    expect(sent(fetchMock)).toEqual([`GET ${path}`])
  })

  it.each([0, -2, 1.5, Number.NaN])(
    'finds nothing for an id of %s without asking the server',
    async (id) => {
      const fetchMock = mockApi({})

      const { result } = renderQueryHook(() => useDeal(id))

      await waitFor(() => expect(result.current.isError).toBe(true))
      expect(result.current.error).toBeInstanceOf(ApiError)
      expect(result.current.error).toHaveProperty('isNotFound', true)
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('passes on a record that no longer exists', async () => {
    mockApi({ 'GET /contacts/8': reply(404, { detail: 'Contact not found' }) })

    const { result } = renderQueryHook(() => useContact(8))

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.message).toBe('Contact not found')
  })
})

describe('useTimeline', () => {
  it('fetches a contact’s activities', async () => {
    const fetchMock = mockApi({ 'GET /activities?contact_id=5': [{ id: 1 }] })

    const { result } = renderQueryHook(() => useTimeline({ contactId: 5 }))

    await waitFor(() => expect(result.current.data).toEqual([{ id: 1 }]))
    expect(sent(fetchMock)).toEqual(['GET /activities?contact_id=5'])
  })

  it('fetches a deal’s activities', async () => {
    const fetchMock = mockApi({ 'GET /activities?deal_id=6': [] })

    const { result } = renderQueryHook(() => useTimeline({ dealId: 6 }))

    await waitFor(() => expect(result.current.data).toEqual([]))
    expect(sent(fetchMock)).toEqual(['GET /activities?deal_id=6'])
  })
})

describe('useDashboard', () => {
  it('fetches the dashboard again every time it opens', async () => {
    const fetchMock = mockApi({ 'GET /dashboard': { today: '2026-12-03' } })
    const { wrapper } = setup()

    const first = renderHook(() => useDashboard(), { wrapper })
    await waitFor(() => expect(first.result.current.data).toEqual({ today: '2026-12-03' }))
    first.unmount()

    const second = renderHook(() => useDashboard(), { wrapper })
    await waitFor(() => expect(sent(fetchMock)).toEqual(['GET /dashboard', 'GET /dashboard']))
    await waitFor(() => expect(second.result.current.isFetching).toBe(false))
  })
})

describe('useDeletePreview', () => {
  it('fetches the counts for the dialog once it is open', async () => {
    const preview = {
      kind: 'organization',
      id: 2,
      name: 'Lakeside',
      deletes: { deals: 1, activities: 0 },
      keeps: { contacts: 3, deals: 0 },
    }
    const fetchMock = mockApi({ 'GET /organizations/2/delete-preview': preview })

    const { result } = renderQueryHook(() => useDeletePreview('organization', 2, true))

    await waitFor(() => expect(result.current.data).toEqual(preview))
    expect(sent(fetchMock)).toEqual(['GET /organizations/2/delete-preview'])
  })

  it('asks for nothing while the dialog is closed', async () => {
    const fetchMock = mockApi({})

    const { result } = renderQueryHook(() => useDeletePreview('activity', 2, false))

    expect(result.current.fetchStatus).toBe('idle')
    expect(result.current.data).toBeUndefined()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

/** The hooks that add or save an organization, a contact or a deal, with the path and noun of each. */
type SaveHook = () => { mutateAsync: (save: { id?: number; body: unknown }) => Promise<unknown> }
const SAVES: [string, SaveHook, string, string][] = [
  ['organization', useSaveOrganization, 'organizations', 'Organization'],
  ['contact', useSaveContact, 'contacts', 'Contact'],
  ['deal', useSaveDeal, 'deals', 'Deal'],
]

describe('saving a record', () => {
  it.each(SAVES)('adds a new %s and says so', async (_name, useSave, path, noun) => {
    const fetchMock = mockApi({ [`POST /${path}`]: { id: 9, name: 'New' } })

    const { result } = renderQueryHook(() => useSave())
    await act(() => result.current.mutateAsync({ body: { name: 'New' } }))

    expect(await screen.findByText(`${noun} added`)).toBeInTheDocument()
    expect(bodySentTo(fetchMock, `POST /${path}`)).toEqual({ name: 'New' })
  })

  it.each(SAVES)('saves changes to a %s and says so', async (_name, useSave, path, noun) => {
    const fetchMock = mockApi({ [`PATCH /${path}/4`]: { id: 4, name: 'Renamed' } })

    const { result } = renderQueryHook(() => useSave())
    await act(() => result.current.mutateAsync({ id: 4, body: { name: 'Renamed' } }))

    expect(await screen.findByText(`${noun} saved`)).toBeInTheDocument()
    expect(bodySentTo(fetchMock, `PATCH /${path}/4`)).toEqual({ name: 'Renamed' })
  })

  it('refetches the CRM’s lists after a save', async () => {
    const fetchMock = mockApi({
      'GET /organizations': [],
      'POST /organizations': { id: 1, name: 'Lakeside' },
    })

    const { result } = renderQueryHook(() => ({
      list: useOrganizations(),
      save: useSaveOrganization(),
    }))
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    await act(() => result.current.save.mutateAsync({ body: { name: 'Lakeside' } }))

    expect(sent(fetchMock)).toEqual([
      'GET /organizations',
      'POST /organizations',
      'GET /organizations',
    ])
  })

  it('leaves a refused save to the form, without a toast', async () => {
    mockApi({ 'POST /deals': reply(422, { errors: { name: 'Enter a name' } }) })

    const { result } = renderQueryHook(() => useSaveDeal())

    await act(async () => {
      await expect(result.current.mutateAsync({ body: {} })).rejects.toMatchObject({
        status: 422,
        fieldErrors: { name: 'Enter a name' },
      })
    })
    expect(screen.queryByText('Deal added')).not.toBeInTheDocument()
  })
})

describe('useSaveActivity', () => {
  it('logs a new activity', async () => {
    const fetchMock = mockApi({ 'POST /activities': { id: 3 } })

    const { result } = renderQueryHook(() => useSaveActivity())
    await act(() => result.current.mutateAsync({ body: { description: 'Called' } }))

    expect(await screen.findByText('Activity logged')).toBeInTheDocument()
    expect(bodySentTo(fetchMock, 'POST /activities')).toEqual({ description: 'Called' })
  })

  it('saves changes to an activity', async () => {
    const fetchMock = mockApi({ 'PATCH /activities/3': { id: 3 } })

    const { result } = renderQueryHook(() => useSaveActivity())
    await act(() => result.current.mutateAsync({ id: 3, body: { description: 'Emailed' } }))

    expect(await screen.findByText('Activity saved')).toBeInTheDocument()
    expect(bodySentTo(fetchMock, 'PATCH /activities/3')).toEqual({ description: 'Emailed' })
  })
})

describe('useSetDone', () => {
  it('marks a follow-up done', async () => {
    const fetchMock = mockApi({ 'PATCH /activities/7': { id: 7, done: true } })

    const { result } = renderQueryHook(() => useSetDone())
    await act(() => result.current.mutateAsync({ id: 7, done: true }))

    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument()
    expect(bodySentTo(fetchMock, 'PATCH /activities/7')).toEqual({ done: true })
  })

  it('marks a follow-up not done again', async () => {
    const fetchMock = mockApi({ 'PATCH /activities/7': { id: 7, done: false } })

    const { result } = renderQueryHook(() => useSetDone())
    await act(() => result.current.mutateAsync({ id: 7, done: false }))

    expect(await screen.findByText('Follow-up marked not done')).toBeInTheDocument()
    expect(bodySentTo(fetchMock, 'PATCH /activities/7')).toEqual({ done: false })
  })

  it('says so when the follow-up no longer exists', async () => {
    mockApi({ 'PATCH /activities/7': reply(404, { detail: 'Activity not found' }) })

    const { result } = renderQueryHook(() => useSetDone())
    act(() => result.current.mutate({ id: 7, done: true }))

    expect(
      await screen.findByText('This record no longer exists. Refresh the page.'),
    ).toBeInTheDocument()
  })
})

describe('useDeleteRecord', () => {
  it.each<[RecordKind, string, string]>([
    ['organization', 'DELETE /organizations/4', 'Organization deleted'],
    ['contact', 'DELETE /contacts/4', 'Contact deleted'],
    ['deal', 'DELETE /deals/4', 'Deal deleted'],
    ['activity', 'DELETE /activities/4', 'Activity deleted'],
  ])('deletes an %s and says so', async (kind, key, message) => {
    const fetchMock = mockApi({ [key]: {} })

    const { result } = renderQueryHook(() => useDeleteRecord(kind))
    await act(() => result.current.mutateAsync(4))

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(sent(fetchMock)).toEqual([key])
  })

  it('refetches the rest of the CRM, but not the deleted record or its delete preview', async () => {
    const fetchMock = mockApi({
      'GET /deals': BOARD,
      'GET /deals/3': BOARD[2],
      'GET /deals/3/delete-preview': {
        kind: 'deal',
        id: 3,
        name: 'Deal 3',
        deletes: { deals: 0, activities: 2 },
        keeps: { contacts: 0, deals: 0 },
      },
      'DELETE /deals/3': {},
    })

    const { result } = renderQueryHook(() => ({
      deals: useDeals(),
      deal: useDeal(3),
      preview: useDeletePreview('deal', 3, true),
      remove: useDeleteRecord('deal'),
    }))
    await waitFor(() => expect(result.current.preview.data).toBeDefined())
    await waitFor(() => expect(result.current.deal.data).toBeDefined())
    await waitFor(() => expect(result.current.deals.data).toBeDefined())
    await act(() => result.current.remove.mutateAsync(3))

    expect(sent(fetchMock).filter((request) => request === 'GET /deals')).toHaveLength(2)
    expect(sent(fetchMock).filter((request) => request === 'GET /deals/3')).toHaveLength(1)
    expect(
      sent(fetchMock).filter((request) => request === 'GET /deals/3/delete-preview'),
    ).toHaveLength(1)
  })

  it('leaves a refused delete to the dialog', async () => {
    mockApi({ 'DELETE /deals/3': reply(409, { detail: 'This deal has changed' }) })

    const { result } = renderQueryHook(() => useDeleteRecord('deal'))

    await act(async () => {
      await expect(result.current.mutateAsync(3)).rejects.toThrow('This deal has changed')
    })
    expect(screen.queryByText('Deal deleted')).not.toBeInTheDocument()
  })
})

describe('useForgetRecord', () => {
  it('drops a deleted record nothing is showing', async () => {
    mockApi({ 'GET /deals/3': BOARD[2] })
    const { wrapper, queryClient } = setup()
    const page = renderHook(() => useDeal(3), { wrapper })
    await waitFor(() => expect(page.result.current.data).toBeDefined())
    page.unmount()

    const { result } = renderHook(() => useForgetRecord('deal'), { wrapper })
    act(() => result.current(3))

    expect(queryClient.getQueryData(['crm', 'deals', 3])).toBeUndefined()
  })

  it('waits for the record’s page to close before dropping it', async () => {
    mockApi({ 'GET /contacts/5': { id: 5 }, 'GET /contacts/6': { id: 6 } })
    const { wrapper, queryClient } = setup()
    const page = renderHook(() => useContact(5), { wrapper })
    const otherPage = renderHook(() => useContact(6), { wrapper })
    await waitFor(() => expect(page.result.current.data).toEqual({ id: 5 }))
    await waitFor(() => expect(otherPage.result.current.data).toEqual({ id: 6 }))

    const { result } = renderHook(() => useForgetRecord('contact'), { wrapper })
    act(() => result.current(5))
    expect(queryClient.getQueryData(['crm', 'contacts', 5])).toEqual({ id: 5 })

    otherPage.unmount()
    expect(queryClient.getQueryData(['crm', 'contacts', 5])).toEqual({ id: 5 })

    page.unmount()
    expect(queryClient.getQueryData(['crm', 'contacts', 5])).toBeUndefined()
    expect(queryClient.getQueryData(['crm', 'contacts', 6])).toEqual({ id: 6 })
  })

  it('does nothing for a record that was never fetched', () => {
    mockApi({})
    const { result, queryClient } = renderQueryHook(() => useForgetRecord('organization'))

    act(() => result.current(1))

    expect(queryClient.getQueryCache().getAll()).toEqual([])
  })
})

describe('useMoveDeal', () => {
  /** The board loaded, then every request held back until the test releases it. */
  async function loadBoard(routes: Parameters<typeof mockApi>[0]) {
    const fetchMock = mockApi({ 'GET /deals': BOARD, ...routes })
    const hook = renderQueryHook(() => ({ deals: useDeals(), mover: useMoveDeal() }))
    await waitFor(() => expect(hook.result.current.deals.data).toEqual(BOARD))
    return { ...hook, fetchMock, ...holdRequests(fetchMock) }
  }

  it('moves the card before the server replies, then says where it went', async () => {
    const { result, fetchMock, waiting, releaseNext } = await loadBoard({
      'POST /deals/1/move': deal(1, 'pilot_results', 0, { probability: 60 }),
    })

    act(() => result.current.mover.move({ id: 1, stage: 'pilot_results', index: 0 }))

    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(placeOf(result.current.deals.data, 1)).toEqual({
      stage: 'pilot_results',
      position: 0,
      probability: 60,
    })
    expect(placeOf(result.current.deals.data, 3)).toMatchObject({ position: 1 })
    expect(placeOf(result.current.deals.data, 2)).toMatchObject({ position: 0 })
    expect(result.current.mover.isPending).toBe(true)

    releaseNext()
    expect(await screen.findByText('Moved to Pilot & Results')).toBeInTheDocument()
    expect(bodySentTo(fetchMock, 'POST /deals/1/move')).toEqual({
      stage: 'pilot_results',
      index: 0,
    })

    // Once the move settles, the board is fetched again.
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()
    await waitFor(() => expect(sent(fetchMock)).toContain('GET /deals'))
    await waitFor(() => expect(result.current.deals.isFetching).toBe(false))
  })

  it("doesn't fetch the board again on focus while a move is on its way", async () => {
    const { result, waiting, releaseNext } = await loadBoard({
      'POST /deals/1/move': deal(1, 'won', 0, { probability: 100 }),
    })
    act(() => result.current.mover.move({ id: 1, stage: 'won', index: 0 }))
    await waitFor(() => expect(waiting).toHaveLength(1))

    // The tab comes back into focus with the move still held.
    act(() => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    expect(waiting).toHaveLength(1)
    expect(placeOf(result.current.deals.data, 1)).toMatchObject({ stage: 'won' })

    releaseNext()
    expect(await screen.findByText('Moved to Won')).toBeInTheDocument()
    // Once it settles, the board is fetched again, and the card stays where it went.
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()
    await waitFor(() => expect(result.current.deals.isFetching).toBe(false))
    focusManager.setFocused(undefined)
  })

  it('says the deal moved when it stays in its column', async () => {
    const { result, waiting, releaseNext } = await loadBoard({
      'POST /deals/2/move': deal(2, 'demo', 0),
    })

    act(() => result.current.mover.move({ id: 2, stage: 'demo', index: 0 }))
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(placeOf(result.current.deals.data, 2)).toMatchObject({ stage: 'demo', position: 0 })
    releaseNext()

    expect(await screen.findByText('Deal moved')).toBeInTheDocument()
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()
    await waitFor(() => expect(result.current.deals.isFetching).toBe(false))
  })

  it('puts the board back and gives the server’s reason when a move is refused', async () => {
    const reason = 'This deal was changed somewhere else. Refresh the page.'
    const { result, waiting, releaseNext } = await loadBoard({
      'POST /deals/1/move': reply(409, { detail: reason }),
    })

    act(() => result.current.mover.move({ id: 1, stage: 'won', index: 0 }))
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(placeOf(result.current.deals.data, 1)).toEqual({
      stage: 'won',
      position: 0,
      probability: 100,
    })

    releaseNext()
    expect(await screen.findByText(reason)).toBeInTheDocument()
    // Put back at once, while the refetch is still on its way.
    await waitFor(() => expect(result.current.deals.data).toEqual(BOARD))
    await waitFor(() => expect(waiting).toHaveLength(1))

    releaseNext()
    await waitFor(() => expect(result.current.deals.isFetching).toBe(false))
    expect(result.current.deals.data).toEqual(BOARD)
  })

  it('says to check Accountable is running when a move fails for another reason', async () => {
    const { result, waiting, releaseNext } = await loadBoard({
      'POST /deals/1/move': reply(500),
    })

    act(() => result.current.mover.move({ id: 1, stage: 'lost', index: 0 }))
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()

    expect(
      await screen.findByText(
        "Couldn't move the deal. Check that Accountable is running and try again.",
      ),
    ).toBeInTheDocument()
    await waitFor(() => expect(result.current.deals.data).toEqual(BOARD))
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()
    await waitFor(() => expect(result.current.deals.isFetching).toBe(false))
  })

  it('runs moves one at a time and refetches once the last one settles', async () => {
    const { result, fetchMock, waiting, releaseNext } = await loadBoard({
      'POST /deals/1/move': deal(1, 'pilot_results', 0, { probability: 60 }),
      'POST /deals/2/move': deal(2, 'won', 0, { probability: 100 }),
    })

    act(() => {
      result.current.mover.move({ id: 1, stage: 'pilot_results', index: 0 })
      result.current.mover.move({ id: 2, stage: 'won', index: 0 })
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(placeOf(result.current.deals.data, 1)).toMatchObject({ stage: 'pilot_results' })
    expect(placeOf(result.current.deals.data, 2)).toMatchObject({ stage: 'won' })

    releaseNext()
    expect(await screen.findByText('Moved to Pilot & Results')).toBeInTheDocument()
    await waitFor(() => expect(waiting).toHaveLength(1))
    expect(sent(fetchMock)).toEqual(['GET /deals', 'POST /deals/1/move'])

    releaseNext()
    expect(await screen.findByText('Moved to Won')).toBeInTheDocument()
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()
    await waitFor(() => expect(result.current.deals.isFetching).toBe(false))
    expect(sent(fetchMock)).toEqual([
      'GET /deals',
      'POST /deals/1/move',
      'POST /deals/2/move',
      'GET /deals',
    ])
  })

  it('skips a move queued behind one the server refused', async () => {
    const reason = 'This deal was changed somewhere else. Refresh the page.'
    const { result, fetchMock, waiting, releaseNext } = await loadBoard({
      'POST /deals/1/move': reply(409, { detail: reason }),
      'POST /deals/2/move': deal(2, 'won', 0, { probability: 100 }),
    })

    act(() => {
      result.current.mover.move({ id: 1, stage: 'pilot_results', index: 0 })
      result.current.mover.move({ id: 2, stage: 'won', index: 0 })
    })
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()

    expect(await screen.findByText(reason)).toBeInTheDocument()
    await waitFor(() => expect(result.current.deals.data).toEqual(BOARD))
    await waitFor(() => expect(waiting).toHaveLength(1))
    releaseNext()
    await waitFor(() => expect(result.current.deals.isFetching).toBe(false))
    expect(sent(fetchMock)).toEqual(['GET /deals', 'POST /deals/1/move', 'GET /deals'])
    expect(screen.queryByText('Moved to Won')).not.toBeInTheDocument()
    expect(result.current.deals.data).toEqual(BOARD)
  })

  it('still sends a move when the board isn’t loaded', async () => {
    const fetchMock = mockApi({ 'POST /deals/5/move': deal(5, 'demo', 0) })

    const { result } = renderQueryHook(() => useMoveDeal())
    act(() => result.current.move({ id: 5, stage: 'demo', index: 0 }))

    expect(await screen.findByText('Deal moved')).toBeInTheDocument()
    expect(sent(fetchMock)).toEqual(['POST /deals/5/move'])
  })

  it('reports a refused move when the board isn’t loaded', async () => {
    mockApi({ 'POST /deals/5/move': reply(409, { detail: 'That deal no longer exists.' }) })

    const { result } = renderQueryHook(() => useMoveDeal())
    act(() => result.current.move({ id: 5, stage: 'demo', index: 0 }))

    expect(await screen.findByText('That deal no longer exists.')).toBeInTheDocument()
  })
})
