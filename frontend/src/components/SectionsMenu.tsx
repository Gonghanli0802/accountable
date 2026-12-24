import * as Dialog from '@radix-ui/react-dialog'
import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useIsCurrent, type RailItem } from './Rail'

function MenuLink({ item, onPick }: { item: RailItem; onPick: () => void }) {
  const current = useIsCurrent(item)
  return (
    <Link
      to={item.to}
      aria-current={current ? 'page' : undefined}
      className={current ? 'sections-link active' : 'sections-link'}
      onClick={onPick}
    >
      <item.icon size={20} aria-hidden="true" />
      {item.label}
    </Link>
  )
}

/** A phone's five sections by their full names, over the page, behind the button at the bar's left. */
export function SectionsMenu({ items }: { items: RailItem[] }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className="bar-button" aria-label="Sections">
          <Menu size={22} aria-hidden="true" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="sections-menu" aria-describedby={undefined}>
          <Dialog.Title className="visually-hidden">Sections</Dialog.Title>
          <div className="sections-head">
            <Dialog.Close asChild>
              <button type="button" className="bar-button" aria-label="Close">
                <X size={22} aria-hidden="true" />
              </button>
            </Dialog.Close>
            <span className="bar-name">Accountable</span>
          </div>
          <nav aria-label="Sections">
            {items.map((item) => (
              <MenuLink key={item.to} item={item} onPick={() => setOpen(false)} />
            ))}
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
