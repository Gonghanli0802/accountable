/** The CRM's query and mutation hooks. After a change, the CRM's queries are refetched. */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError, api, saveErrorMessage } from '../lib/api'
import { todayISO } from '../lib/dates'
import { applyMove } from './board'
import { stageName } from './stages'
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DeletePreview,
  Organization,
  OrganizationDetail,
  OrganizationListItem,
  RecordKind,
  StageKey,
} from './types'

export const keys = {
  all: ['crm'] as const,
  organizations: ['crm', 'organizations'] as const,
  organization: (id: number) => ['crm', 'organizations', id] as const,
  contacts: ['crm', 'contacts'] as const,
  contact: (id: number) => ['crm', 'contacts', id] as const,
  deals: ['crm', 'deals'] as const,
  deal: (id: number) => ['crm', 'deals', id] as const,
  timeline: (on: TimelineFor) => ['crm', 'activities', on] as const,
  dashboard: ['crm', 'dashboard'] as const,
  deletePreview: (kind: RecordKind, id: number) => ['crm', 'delete-preview', kind, id] as const,
}

export type TimelineFor = { contactId: number } | { dealId: number }

const PATHS: Record<RecordKind, string> = {
  organization: 'organizations',
  contact: 'contacts',
  deal: 'deals',
  activity: 'activities',
}

// ---------- queries ----------

/** One record. An id from the address that isn't a whole number above 0 can't name one, so it's not found. */
function getRecord<T>(path: string, id: number): Promise<T> {
  if (!Number.isSafeInteger(id) || id < 1) return Promise.reject(new ApiError(404, 'Not found'))
  return api.get<T>(`/${path}/${id}`)
}

export const useOrganizations = () =>
  useQuery({
    queryKey: keys.organizations,
    queryFn: () => api.get<OrganizationListItem[]>('/organizations'),
  })

export const useOrganization = (id: number) =>
  useQuery({
    queryKey: keys.organization(id),
    queryFn: () => getRecord<OrganizationDetail>('organizations', id),
  })

export const useContacts = () =>
  useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>('/contacts') })

export const useContact = (id: number) =>
  useQuery({ queryKey: keys.contact(id), queryFn: () => getRecord<ContactDetail>('contacts', id) })

const MOVES = ['crm', 'move'] as const

const movesPending = (client: QueryClient) => client.isMutating({ mutationKey: MOVES }) > 0

export function useDeals() {
  const client = useQueryClient()
  // Fetching the board again while a move is on its way would put the card back until the move
  // lands. The last move to settle fetches it again instead.
  const unlessMoving = () => !movesPending(client)
  return useQuery({
    queryKey: keys.deals,
    queryFn: () => api.get<Deal[]>('/deals'),
    refetchOnWindowFocus: unlessMoving,
    refetchOnReconnect: unlessMoving,
  })
}

export const useDeal = (id: number) =>
  useQuery({ queryKey: keys.deal(id), queryFn: () => getRecord<Deal>('deals', id) })

export const useTimeline = (on: TimelineFor) =>
  useQuery({
    queryKey: keys.timeline(on),
    queryFn: () =>
      api.get<Activity[]>(
        'contactId' in on
          ? `/activities?contact_id=${on.contactId}`
          : `/activities?deal_id=${on.dealId}`,
      ),
  })

/** Fetched again every time the dashboard opens, so it reflects every change made elsewhere. */
export const useDashboard = () =>
  useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api.get<Dashboard>('/dashboard'),
    refetchOnMount: 'always',
    staleTime: 0,
  })

/** The counts for the delete dialog. An activity has no linked records, so it needs none. */
export const useDeletePreview = (kind: RecordKind, id: number, enabled: boolean) =>
  useQuery({
    queryKey: keys.deletePreview(kind, id),
    queryFn: () => api.get<DeletePreview>(`/${PATHS[kind]}/${id}/delete-preview`),
    enabled,
    staleTime: 0,
    gcTime: 0,
  })

// ---------- changes ----------

function useRefetchAll() {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: keys.all })
}

type Save<T> = { id?: number; body: T }

function useSave<Body, Reply>(path: string, noun: string) {
  const refetch = useRefetchAll()
  return useMutation({
    mutationFn: ({ id, body }: Save<Body>) =>
      id === undefined
        ? api.post<Reply>(`/${path}`, body)
        : api.patch<Reply>(`/${path}/${id}`, body),
    onSuccess: (_reply, { id }) => {
      toast.success(`${noun} ${id === undefined ? 'added' : 'saved'}`)
      return refetch()
    },
  })
}

export const useSaveOrganization = () =>
  useSave<unknown, Organization>('organizations', 'Organization')
export const useSaveContact = () => useSave<unknown, Contact>('contacts', 'Contact')
export const useSaveDeal = () => useSave<unknown, Deal>('deals', 'Deal')

export function useSaveActivity() {
  const refetch = useRefetchAll()
  return useMutation({
    mutationFn: ({ id, body }: Save<unknown>) =>
      id === undefined
        ? api.post<Activity>('/activities', body)
        : api.patch<Activity>(`/activities/${id}`, body),
    onSuccess: (_reply, { id }) => {
      toast.success(id === undefined ? 'Activity logged' : 'Activity saved')
      return refetch()
    },
  })
}

/** Mark a follow-up done, or not done again. */
export function useSetDone() {
  const refetch = useRefetchAll()
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}`, { done }),
    onSuccess: (_reply, { done }) => {
      toast.success(done ? 'Follow-up marked done' : 'Follow-up marked not done')
      return refetch()
    },
    onError: (error) => {
      if (!(error instanceof ApiError && error.isSignedOut)) toast.error(saveErrorMessage(error))
    },
  })
}

const DELETED: Record<RecordKind, string> = {
  organization: 'Organization deleted',
  contact: 'Contact deleted',
  deal: 'Deal deleted',
  activity: 'Activity deleted',
}

export function useDeleteRecord(kind: RecordKind) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete<DeletePreview>(`/${PATHS[kind]}/${id}`),
    onSuccess: (_reply, id) => {
      toast.success(DELETED[kind])
      // Refetch everything except the deleted record itself and the delete previews, which would only find nothing.
      return client.invalidateQueries({
        queryKey: keys.all,
        predicate: (query) => {
          const [, path, recordId] = query.queryKey
          return path !== 'delete-preview' && !(path === PATHS[kind] && recordId === id)
        },
      })
    },
  })
}

/**
 * Drop a deleted record from the cache, so going Back to its page fetches it and finds nothing.
 * While its page is still open, it waits for the page to close: dropping it sooner makes the page fetch it again.
 */
export function useForgetRecord(kind: RecordKind) {
  const client = useQueryClient()
  return (id: number) => {
    const cache = client.getQueryCache()
    const query = cache.find({ queryKey: ['crm', PATHS[kind], id], exact: true })
    if (!query) return
    if (query.getObserversCount() === 0) return cache.remove(query)
    const stop = cache.subscribe((event) => {
      if (
        event.query === query &&
        event.type === 'observerRemoved' &&
        query.getObserversCount() === 0
      ) {
        stop()
        cache.remove(query)
      }
    })
  }
}

type MoveVars = { id: number; stage: StageKey; index: number }

/** A move queued behind one the server refused. Its place was worked out on a board that never existed. */
class SkippedMove extends Error {}

// Counts refused moves. A queued move remembers the count when it was made, and is skipped if it changed.
let refusedMoves = 0

/**
 * Move a deal on the pipeline. The cached deals change at once (before the request is even sent), so
 * the cards and totals move before the server replies. Moves run one at a time, and the CRM's queries
 * are refetched once the last one settles. A refused move puts the board back and says so.
 */
export function useMoveDeal() {
  const client = useQueryClient()
  const mutation = useMutation({
    mutationKey: MOVES,
    scope: { id: 'deal-moves' },
    mutationFn: ({
      id,
      stage,
      index,
      refusedBefore,
    }: MoveVars & { before?: Deal[]; refusedBefore: number }) =>
      refusedBefore === refusedMoves
        ? api.post<Deal>(`/deals/${id}/move`, { stage, index })
        : Promise.reject(new SkippedMove()),
    onMutate: async ({ id, stage, index, refusedBefore }) => {
      if (refusedBefore !== refusedMoves) return
      // A refetch still in flight would overwrite the instant update with the old order.
      await client.cancelQueries({ queryKey: keys.deals, exact: true })
      const current = client.getQueryData<Deal[]>(keys.deals)
      // Applying the same move again changes nothing, so this only matters if a refetch got in between.
      if (current)
        client.setQueryData<Deal[]>(keys.deals, applyMove(current, id, stage, index, todayISO()))
    },
    onSuccess: (deal, { before }) => {
      const fromStage = before?.find((d) => d.id === deal.id)?.stage
      toast.success(
        fromStage && fromStage !== deal.stage ? `Moved to ${stageName(deal.stage)}` : 'Deal moved',
      )
    },
    onError: (error, { before }) => {
      // The refused move already put the board back, to before this one as well.
      if (error instanceof SkippedMove) return
      refusedMoves += 1
      if (before) client.setQueryData<Deal[]>(keys.deals, before)
      // Signed out: the sign-in screen has taken the page's place, so there's nothing to say.
      if (error instanceof ApiError && error.isSignedOut) return
      toast.error(
        error instanceof ApiError && error.status === 409
          ? error.message
          : "Couldn't move the deal. Check that Accountable is running and try again.",
      )
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey: MOVES }) <= 1)
        return client.invalidateQueries({ queryKey: keys.all })
    },
  })

  function move(vars: MoveVars) {
    const before = client.getQueryData<Deal[]>(keys.deals)
    if (before)
      client.setQueryData<Deal[]>(
        keys.deals,
        applyMove(before, vars.id, vars.stage, vars.index, todayISO()),
      )
    mutation.mutate({ ...vars, before, refusedBefore: refusedMoves })
  }

  return { move, isPending: mutation.isPending }
}
