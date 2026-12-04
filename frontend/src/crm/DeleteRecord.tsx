import { ConfirmDelete } from '../components/ConfirmDelete'
import { loadErrorMessage, saveErrorMessage } from '../lib/api'
import { deleteMessage } from './deleteMessage'
import { useDeleteRecord, useDeletePreview, useForgetRecord } from './queries'
import type { DeletePreview, RecordKind } from './types'

const TITLES: Record<RecordKind, string> = {
  organization: 'Delete organization',
  contact: 'Delete contact',
  deal: 'Delete deal',
  activity: 'Delete activity',
}

type Props = {
  kind: RecordKind
  id: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
  /** An activity has no preview to name it, so its description is passed in. */
  name?: string
}

/** Asks first, with the counts from the backend's preview, then deletes. */
export function DeleteRecord({ kind, id, open, onOpenChange, onDeleted, name = '' }: Props) {
  const preview = useDeletePreview(kind, id, open && kind !== 'activity')
  const remove = useDeleteRecord(kind)
  const forget = useForgetRecord(kind)
  const counts: DeletePreview | undefined =
    kind === 'activity'
      ? { kind, id, name, deletes: { deals: 0, activities: 0 }, keeps: { contacts: 0, deals: 0 } }
      : preview.data
  const message = counts ? deleteMessage(counts) : null
  const loadError = preview.isError ? loadErrorMessage(preview.error) : null
  return (
    <ConfirmDelete
      open={open}
      onOpenChange={(next) => {
        if (!next) remove.reset()
        onOpenChange(next)
      }}
      title={TITLES[kind]}
      sentence={message?.sentence ?? null}
      buttonLabel={message?.button ?? TITLES[kind]}
      pending={remove.isPending}
      error={remove.isError ? saveErrorMessage(remove.error) : loadError}
      onConfirm={() =>
        remove.mutate(id, {
          onSuccess: () => {
            onOpenChange(false)
            onDeleted?.()
            // After leaving its page, so Back can't show the deleted record from the cache.
            forget(id)
          },
        })
      }
    />
  )
}
