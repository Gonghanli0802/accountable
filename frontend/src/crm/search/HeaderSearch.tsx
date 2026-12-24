import * as Popover from '@radix-ui/react-popover'
import { Building2, CircleDollarSign, Search, User, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { useNavigate } from 'react-router'
import { useLayout } from '../../lib/layout'
import { stageName } from '../stages'
import { matched } from './matched'
import { useSearchText } from './searchText'
import { useSearch, type SearchResults } from './useSearch'

export const SEARCH_LABEL = 'Search organizations, contacts and deals'
/** How long typing has to pause before the box searches. */
export const SEARCH_PAUSE_MS = 250

const NO_ORGANIZATION = 'No organization'

type Result = { key: string; name: string; line: string | null; to: string }
type Group = { kind: string; icon: LucideIcon; total: number; results: Result[] }

/** The groups in order, each with its count, leaving out any with no matches. */
export function groupsOf(data: SearchResults): Group[] {
  const groups: Group[] = [
    {
      kind: 'Organizations',
      icon: Building2,
      total: data.organizations.total,
      results: data.organizations.results.map((o) => ({
        key: `organization-${o.id}`,
        name: o.name,
        line: o.industry,
        to: `/organizations/${o.id}`,
      })),
    },
    {
      kind: 'Contacts',
      icon: User,
      total: data.contacts.total,
      results: data.contacts.results.map((c) => ({
        key: `contact-${c.id}`,
        name: c.name,
        line: c.organization_name ?? NO_ORGANIZATION,
        to: `/contacts/${c.id}`,
      })),
    },
    {
      kind: 'Deals',
      icon: CircleDollarSign,
      total: data.deals.total,
      results: data.deals.results.map((d) => ({
        key: `deal-${d.id}`,
        name: d.name,
        line: `${d.organization_name ?? NO_ORGANIZATION} · ${stageName(d.stage)}`,
        to: `/deals/${d.id}`,
      })),
    },
  ]
  return groups.filter((group) => group.results.length > 0)
}

/**
 * The value, once it has stopped changing for a moment. Emptied, it settles at once, so the same
 * text typed again is a new search.
 */
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), value ? ms : 0)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

function Name({ name, term }: { name: string; term: string }) {
  const { before, match, after } = matched(name, term)
  return (
    <span className="search-name">
      {before}
      {match && <b>{match}</b>}
      {after}
    </span>
  )
}

/** What a screen reader hears once the results arrive. */
function announcement(term: string, groups: Group[] | null): string {
  if (groups === null) return "Couldn't search"
  const total = groups.reduce((sum, group) => sum + group.total, 0)
  if (total === 0) return `No matches for '${term}'`
  return total === 1 ? '1 result' : `${total} results`
}

/** Down and up move through the results, wrapping round at either end. */
const moved = (index: number, by: number, count: number) => (index + by + count) % count

type ListProps = {
  listId: string
  groups: Group[] | null
  term: string
  active: number
  onChoose: (index: number) => void
  onOpen: (result: Result) => void
}

/** The results, grouped, as one listbox the arrow keys move through. */
function ResultList({ listId, groups, term, active, onChoose, onOpen }: ListProps) {
  // Where each group's results start in the list.
  const starts = (groups ?? []).map((_, g) =>
    (groups ?? []).slice(0, g).reduce((sum, group) => sum + group.results.length, 0),
  )
  return (
    <>
      {groups === null && <p className="search-empty">Couldn't search</p>}
      {groups?.length === 0 && <p className="search-empty">No matches for '{term}'</p>}
      <div role="listbox" id={listId} aria-label="Search results">
        {groups?.map((group, g) => (
          <div key={group.kind} role="group" aria-labelledby={`${listId}-${group.kind}`}>
            <div className="search-group-head" id={`${listId}-${group.kind}`}>
              <span>{group.kind}</span>
              <span className="num">{group.total}</span>
            </div>
            {group.results.map((result, r) => {
              const at = starts[g] + r
              return (
                <div
                  key={result.key}
                  id={`${listId}-${at}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={at === active}
                  className={at === active ? 'search-result active' : 'search-result'}
                  // Keeps the focus in the box, so the click lands before the results close.
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => at !== active && onChoose(at)}
                  onClick={() => onOpen(result)}
                  onKeyDown={(event) => event.key === 'Enter' && onOpen(result)}
                >
                  <span className="search-kind" aria-hidden="true">
                    <group.icon size={15} />
                  </span>
                  <span className="search-text">
                    <Name name={result.name} term={term} />
                    {result.line && <span className="search-line">{result.line}</span>}
                  </span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </>
  )
}

/** The text typed, the search it settles into, and which result is chosen. */
function useSearchBox() {
  const { text, setText } = useSearchText()
  const [open, setOpen] = useState(false)
  const term = useSettled(text.trim(), SEARCH_PAUSE_MS)
  // The chosen result belongs to one search: a new search starts again at the first.
  const [chosen, setChosen] = useState({ term: '', index: 0 })
  const search = useSearch(term)
  const groups = search.isError ? null : search.data ? groupsOf(search.data) : []
  const results = groups?.flatMap((group) => group.results) ?? []
  const showing = open && text.trim() !== '' && term !== '' && (search.isError || !!search.data)
  // While the typing pauses, or the next search is on its way, the results on show are the last
  // search's: they stay in view, but the keys can't choose or open them and nothing is announced.
  const current = showing && term === text.trim() && !search.isPlaceholderData
  const active = !current
    ? -1
    : chosen.term === term && chosen.index < results.length
      ? chosen.index
      : 0
  return {
    text,
    setText,
    setOpen,
    term,
    groups,
    results,
    showing,
    current,
    active,
    choose: (index: number) => setChosen({ term, index }),
  }
}

type Props = {
  inputRef?: Ref<HTMLInputElement>
  onType?: () => void
  /** Escape, when there are no results on show for it to close. */
  onLeave?: () => void
  onOpenResult?: () => void
}

/**
 * The search box in every page's header, or on the bar: a combobox whose results open in a floating
 * panel under it. The focus stays in the box; the arrow keys choose a result, and Enter opens it.
 */
export function HeaderSearch({ inputRef, onType, onLeave, onOpenResult }: Props) {
  const navigate = useNavigate()
  const listId = useId()
  const box = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const { text, setText, setOpen, term, groups, results, showing, current, active, choose } =
    useSearchBox()

  // Kept clear of the window's edges by this much.
  const margin = useLayout() === 'phone' ? 16 : 12

  function openResult(result: Result) {
    setText('')
    setOpen(false)
    onOpenResult?.()
    void navigate(result.to)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') return showing ? setOpen(false) : onLeave?.()
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!showing) return setOpen(text.trim() !== '')
      if (current && results.length)
        choose(moved(active, event.key === 'ArrowDown' ? 1 : -1, results.length))
    }
    if (event.key === 'Enter' && current && results[active]) {
      event.preventDefault()
      openResult(results[active])
    }
  }

  return (
    <Popover.Root open={showing} onOpenChange={(next) => !next && setOpen(false)}>
      <Popover.Anchor asChild>
        <div className="header-search" ref={box}>
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-label={SEARCH_LABEL}
            aria-expanded={showing}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={current && results.length ? `${listId}-${active}` : undefined}
            placeholder="Search orgs, contacts, deals"
            autoComplete="off"
            spellCheck={false}
            value={text}
            onChange={(event) => {
              onType?.()
              setText(event.target.value)
              setOpen(event.target.value.trim() !== '')
            }}
            onKeyDown={onKeyDown}
            onBlur={(event) => {
              if (!panel.current?.contains(event.relatedTarget as Node | null)) setOpen(false)
            }}
          />
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          ref={panel}
          className="search-results"
          align="start"
          sideOffset={8}
          collisionPadding={margin}
          // The focus stays in the box, and a click on the box isn't a click outside.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          // The box hears Escape itself, and knows whether it closes the results or the box.
          onEscapeKeyDown={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (box.current?.contains(event.target as Node)) event.preventDefault()
          }}
        >
          <ResultList
            listId={listId}
            groups={groups}
            term={term}
            active={active}
            onChoose={choose}
            onOpen={openResult}
          />
        </Popover.Content>
      </Popover.Portal>
      <span className="visually-hidden" role="status" aria-live="polite">
        {current ? announcement(term, groups) : ''}
      </span>
    </Popover.Root>
  )
}
