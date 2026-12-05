import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { IconButton } from './Button'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  children: ReactNode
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
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay" />
        <RadixDialog.Content
          ref={contentRef}
          className="dialog"
          onOpenAutoFocus={focusMarkedElement}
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
