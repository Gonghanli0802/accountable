import { Button } from '../../components/Button'

export function FormFooter({
  error,
  pending,
  onCancel,
  saveLabel = 'Save',
}: {
  error?: string
  pending: boolean
  onCancel: () => void
  saveLabel?: string
}) {
  return (
    <>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="form-actions">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" disabled={pending}>
          {saveLabel}
        </Button>
      </div>
    </>
  )
}
