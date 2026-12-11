import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { HeaderTools } from './PageHeader'
import { Rail, type RailItem } from './Rail'

type Props = {
  items: RailItem[]
  /** The search box, at the right of every page's header row. */
  search?: ReactNode
  /** Your initials and their menu, at the end of the row. */
  account?: ReactNode
}

/** The rail beside the page, and the tools every page's header row holds. */
export function Shell({ items, search, account }: Props) {
  return (
    <div className="shell">
      <Rail items={items} />
      <main className="main">
        <HeaderTools.Provider value={{ search, account }}>
          <Outlet />
        </HeaderTools.Provider>
      </main>
    </div>
  )
}
