import * as Popover from '@radix-ui/react-popover'
import { useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react'

type Props = {
  /** The panel's name for a screen reader. */
  label: string
  details: ReactNode
  /** What a click with a mouse, or Enter, does instead. */
  onClick?: () => void
  children: ReactElement
}

/**
 * A small panel that a tap opens where a mouse would hover (decision 27), on any touch screen. A
 * tap anywhere else, or Escape, closes it. With a mouse or a keyboard it never shows.
 */
export function TapDetails({ label, details, onClick, children }: Props) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const pressedWith = useRef('')
  const byEscape = useRef(false)

  function press(event: MouseEvent) {
    // Enter and Space send a click with no presses in it.
    const tapped = event.detail > 0 && pressedWith.current !== '' && pressedWith.current !== 'mouse'
    if (tapped) setOpen(!open)
    else onClick?.()
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor
        asChild
        ref={anchor}
        onPointerDown={(event) => (pressedWith.current = event.pointerType)}
        onClick={press}
      >
        {children}
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          className="tap-details"
          aria-label={label}
          sideOffset={6}
          collisionPadding={12}
          onEscapeKeyDown={() => (byEscape.current = true)}
          onCloseAutoFocus={() => {
            if (byEscape.current) anchor.current?.focus()
            byEscape.current = false
          }}
          // A tap on what opened it closes it through `press`, not here as well.
          onInteractOutside={(event) => {
            if (anchor.current?.contains(event.target as Node)) event.preventDefault()
          }}
        >
          {details}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
