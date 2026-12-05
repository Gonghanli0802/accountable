import { Button } from './Button'
import { Dialog } from './Dialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** The sentence to show. Null while it's loading. */
  sentence: string | null
  buttonLabel: string
  onConfirm: () => void
  pending?: boolean
  error?: string | null
}

/** Shows the sentence it's given, a red button and Cancel. It knows nothing about the CRM. */
export function ConfirmDelete({
  open,
  onOpenChange,
  title,
  sentence,
  buttonLabel,
  onConfirm,
  pending,
  error,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title}>
      <p className="confirm-sentence">{sentence ?? 'Counting the linked records…'}</p>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="form-actions">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={pending || sentence === null}>
          {buttonLabel}
        </Button>
      </div>
    </Dialog>
  )
}
