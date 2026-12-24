import * as Tooltip from '@radix-ui/react-tooltip'
import type { LucideIcon } from 'lucide-react'
import { Link, useMatch } from 'react-router'

export type RailItem = {
  to: string
  /** The full section name: the accessible label and tooltip. */
  label: string
  /** The short label under the icon. */
  short: string
  icon: LucideIcon
}

/** A section stays current on its record pages: /organizations/12 keeps Orgs lit. */
export const useIsCurrent = ({ to }: RailItem) =>
  useMatch({ path: to === '/' ? '/' : `${to}/*`, end: to === '/' }) !== null

type RailLinkProps = { item: RailItem; tooltipSide?: 'right' | 'bottom' }

/** A section's icon and short label, on the rail, or on the bar across the top of a tablet. */
export function RailLink({ item, tooltipSide = 'right' }: RailLinkProps) {
  const active = useIsCurrent(item)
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
        <Tooltip.Content side={tooltipSide} sideOffset={8} className="tooltip">
          {item.label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export function RailMark() {
  return (
    <Link to="/" className="rail-mark" aria-label="Accountable home">
      A
    </Link>
  )
}

export function Rail({ items }: { items: RailItem[] }) {
  return (
    <nav className="rail" aria-label="Sections">
      <RailMark />
      {items.map((item) => (
        <RailLink key={item.to} item={item} />
      ))}
    </nav>
  )
}
