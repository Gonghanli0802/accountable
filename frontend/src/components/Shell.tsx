import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { useLayout } from '../lib/layout'
import { HeaderTools, type HeaderToolsValue } from './PageHeader'
import { Rail, type RailItem } from './Rail'
import { TopBar } from './TopBar'

type Props = {
  items: RailItem[]
  /** The search box, at the right of every page's header row on a computer. */
  search?: ReactNode
  /** The search on the bar across the top of a phone or a tablet. */
  barSearch?: ReactNode
  /** Your initials and their menu, at the end of the header row or the bar. */
  account?: ReactNode
}

const NO_TOOLS: HeaderToolsValue = {}

/**
 * The rail beside the page on a computer, with the tools in every page's header row, or the bar
 * above the page on a phone or a tablet, with the tools on it. Only the rail and the bar swap: the
 * page keeps its place, so a change of width never restarts it or loses what's typed.
 */
export function Shell({ items, search, barSearch, account }: Props) {
  const layout = useLayout()
  const onComputer = layout === 'computer'
  return (
    <div className="shell">
      {onComputer ? (
        <Rail items={items} />
      ) : (
        <TopBar items={items} phone={layout === 'phone'} search={barSearch} account={account} />
      )}
      <main className="main">
        <HeaderTools.Provider value={onComputer ? { search, account } : NO_TOOLS}>
          <Outlet />
        </HeaderTools.Provider>
      </main>
    </div>
  )
}
