import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useEffect, useRef, type CSSProperties, type FocusEvent, type ReactNode } from 'react'
import { useVisibleArea, type VisibleArea } from '../lib/visibleArea'
import { IconButton } from './Button'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  children: ReactNode
}

/** For small-screens.css, which fits the dialog above the device's keyboard. */
const visibleAreaStyle = ({ top, height }: VisibleArea) =>
  ({ '--visible-top': `${top}px`, '--visible-height': `${height}px` }) as CSSProperties

/** Clear of the title and the buttons, which stay in place while the fields scroll behind them. */
const bringIntoView = (field?: Element | null) => field?.scrollIntoView({ block: 'nearest' })

/** Safari shows a field when the focus reaches it, but leaves it behind the buttons. */
function showFocusedField({ target }: FocusEvent<HTMLElement>) {
  if (target.closest('.field')) bringIntoView(target)
}

/**
 * A dialog in the middle of the page, 520px wide, over a dimmed page. Escape or Cancel closes it.
 * On opening, focus goes to the element marked `data-autofocus`, or else to the first focusable one.
 */
export function Dialog({ open, onOpenChange, title, description, children }: Props) {
  const contentRef = useRef<HTMLDivElement>(null)
  const focusMarkedElement = (event: Event) => {
    const marked = contentRef.current?.querySelector<HTMLElement>('[data-autofocus]')
    if (!marked) return
    event.preventDefault()
    marked.focus()
  }
  const visibleArea = useVisibleArea(open)
  // The keyboard has just taken some of the room: keep the field being typed in on show.
  useEffect(() => {
    if (visibleArea) bringIntoView(contentRef.current?.querySelector(':focus'))
  }, [visibleArea])
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay" />
        <RadixDialog.Content
          ref={contentRef}
          className="dialog"
          style={visibleArea ? visibleAreaStyle(visibleArea) : undefined}
          onOpenAutoFocus={focusMarkedElement}
          onFocus={showFocusedField}
        >
          <RadixDialog.Title className="dialog-title">{title}</RadixDialog.Title>
          {description ? (
            <RadixDialog.Description className="dialog-description">
              {description}
            </RadixDialog.Description>
          ) : (
            <RadixDialog.Description className="visually-hidden">{title}</RadixDialog.Description>
          )}
          {children}
          <RadixDialog.Close asChild>
            <IconButton label="Close" icon={<X size={18} />} className="dialog-close" />
          </RadixDialog.Close>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
