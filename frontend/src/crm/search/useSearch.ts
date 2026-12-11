import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api'
import type { StageKey } from '../types'

export type SearchResults = {
  organizations: { total: number; results: { id: number; name: string; industry: string | null }[] }
  contacts: {
    total: number
    results: { id: number; name: string; organization_name: string | null }[]
  }
  deals: {
    total: number
    results: { id: number; name: string; organization_name: string | null; stage: StageKey }[]
  }
}

/** Every search asks the backend again, so it finds what teammates have just added. */
export const useSearch = (term: string) =>
  useQuery({
    queryKey: ['crm', 'search', term],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(term)}`),
    enabled: term !== '',
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    // While the next search runs, the last results stay, rather than flashing empty.
    placeholderData: keepPreviousData,
  })
