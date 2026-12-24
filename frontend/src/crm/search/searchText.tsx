import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'

type SearchText = { text: string; setText: (text: string) => void }

const SearchTextContext = createContext<SearchText | null>(null)

/**
 * Keeps what's typed in the search above both the bar and the page's header, so it isn't lost
 * when a change of width moves the box from one to the other. Another page starts empty.
 */
export function SearchTextProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [typed, setTyped] = useState({ text: '', on: pathname })
  const text = typed.on === pathname ? typed.text : ''
  const value = useMemo(
    () => ({ text, setText: (next: string) => setTyped({ text: next, on: pathname }) }),
    [text, pathname],
  )
  return <SearchTextContext value={value}>{children}</SearchTextContext>
}

export function useSearchText(): SearchText {
  const shared = useContext(SearchTextContext)
  if (!shared) throw new Error('The search needs a SearchTextProvider above it')
  return shared
}
