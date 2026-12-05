import { Pencil, Trash2 } from 'lucide-react'
import { IconButton } from '../../components/Button'

export function RowActions({
  name,
  onEdit,
  onDelete,
}: {
  name: string
  onEdit: () => void
  onDelete?: () => void
}) {
  return (
    <span className="row-actions-inner">
      <IconButton label={`Edit ${name}`} icon={<Pencil size={16} />} onClick={onEdit} />
      {onDelete && (
        <IconButton label={`Delete ${name}`} icon={<Trash2 size={16} />} onClick={onDelete} />
      )}
    </span>
  )
}
