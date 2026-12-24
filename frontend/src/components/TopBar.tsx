import type { ReactNode } from 'react'
import { RailLink, RailMark, type RailItem } from './Rail'
import { SectionsMenu } from './SectionsMenu'

type Props = {
  items: RailItem[]
  /** A phone keeps the sections behind a menu button. A tablet has room to spell them out. */
  phone: boolean
  search?: ReactNode
  account?: ReactNode
}

/** The bar across the top of a phone or a tablet, in place of the rail and the header's tools. */
export function TopBar({ items, phone, search, account }: Props) {
  return (
    <div className="top-bar">
      {phone ? (
        <>
          <SectionsMenu items={items} />
          <span className="bar-name">Accountable</span>
        </>
      ) : (
        <nav className="bar-sections" aria-label="Sections">
          <RailMark />
          {items.map((item) => (
            <RailLink key={item.to} item={item} tooltipSide="bottom" />
          ))}
        </nav>
      )}
      <div className="bar-tools">
        {search}
        {account}
      </div>
    </div>
  )
}
