import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { setTeamTimeZone } from '../lib/clock'

/** The signed-in person, and the team's time zone (null without the setting). */
export type Me = {
  id: string
  name: string
  initials: string
  email: string
  time_zone: string | null
}

export const meKey = ['me'] as const

async function fetchMe(): Promise<Me> {
  const me = await api.get<Me>('/me')
  // Before anything shows a date: every "today" and "now" follows the team's clock.
  setTeamTimeZone(me.time_zone)
  return me
}

/** Fetched once per sign-in: signing out empties the cache. */
export const useMe = () =>
  useQuery({ queryKey: meKey, queryFn: fetchMe, staleTime: Infinity, refetchOnWindowFocus: false })
