import * as Popover from '@radix-ui/react-popover'
import * as Tooltip from '@radix-ui/react-tooltip'
import { LogOut } from 'lucide-react'
import { useRef, useState } from 'react'
import { Initials } from '../components/Initials'
import { ThemeChoice } from '../components/ThemeChoice'
import { useMe } from './me'
import { useSession } from './session'

/** The full name in a tooltip, for where it's cut short with "…". */
function WithTooltip({ text, className }: { text: string; className: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <span className={className}>{text}</span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tooltip" sideOffset={6}>
          {text}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

/**
 * Your initials at the end of every page's header row, and the menu under them: who you are, the
 * theme and "Sign out". Escape or a click outside closes it and puts the focus back on the button.
 */
export function UserMenu() {
  const { data: me } = useMe()
  const { signOut } = useSession()
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  if (!me) return null

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <Popover.Trigger asChild>
            <button
              type="button"
              className="initials-button"
              aria-label={`Menu for ${me.name}`}
              onKeyDown={(event) => {
                if (event.key !== 'ArrowDown') return
                event.preventDefault()
                setOpen(true)
              }}
            >
              {me.initials}
            </button>
          </Popover.Trigger>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="tooltip" side="bottom" align="end" sideOffset={6}>
            {me.name}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      <Popover.Portal>
        <Popover.Content
          ref={menu}
          className="user-menu"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Your menu"
          // Start on the theme that's chosen, as a radio group does.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            menu.current?.querySelector<HTMLInputElement>('input:checked')?.focus()
          }}
        >
          <div className="menu-head">
            <Initials name={me.name} size="lg" />
            <div className="menu-who">
              <WithTooltip text={me.name} className="menu-name" />
              <span className="menu-email">{me.email}</span>
            </div>
          </div>
          <div className="menu-line" />
          <ThemeChoice />
          <div className="menu-line" />
          <button type="button" className="menu-item" onClick={() => void signOut()}>
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
