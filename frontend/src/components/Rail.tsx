import * as Tooltip from '@radix-ui/react-tooltip'
import type { LucideIcon } from 'lucide-react'
import { Link, useMatch } from 'react-router'
import { ThemeToggle } from './ThemeToggle'

export type RailItem = {
  to: string
  /** The full section name: the accessible label and tooltip. */
  label: string
  /** The short label under the icon. */
  short: string
  icon: LucideIcon
}

function RailLink({ item }: { item: RailItem }) {
  // A section stays current on its record pages: /organizations/12 keeps Orgs lit.
  const active =
    useMatch({ path: item.to === '/' ? '/' : `${item.to}/*`, end: item.to === '/' }) !== null
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Link
          to={item.to}
          aria-label={item.label}
          aria-current={active ? 'page' : undefined}
          className={active ? 'rail-item active' : 'rail-item'}
        >
          <item.icon size={20} aria-hidden="true" />
          <span aria-hidden="true">{item.short}</span>
        </Link>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={8} className="tooltip">
          {item.label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export function Rail({ items }: { items: RailItem[] }) {
  return (
    <nav className="rail" aria-label="Sections">
      <Link to="/" className="rail-mark" aria-label="Accountable home">
        A
      </Link>
      {items.map((item) => (
        <RailLink key={item.to} item={item} />
      ))}
      <ThemeToggle />
    </nav>
  )
}
