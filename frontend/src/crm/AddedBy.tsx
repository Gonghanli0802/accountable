import { Initials } from '../components/Initials'
import { formatDate } from '../lib/dates'

export const SAMPLE_DATA = 'Sample data'

type Who = {
  added_by: string | null
  changed_by: string | null
  created_at: string
  updated_at: string
}

function Chip({ what, name, at }: { what: string; name: string; at: string }) {
  return (
    <span className="person-chip">
      <Initials name={name} size="sm" />
      <span>
        {what} <b>{name}</b> · {formatDate(at.slice(0, 10))}
      </span>
    </span>
  )
}

/** Under a record page's title: who added it, and who last changed it once someone has. */
export function AddedBy({ record }: { record: Who }) {
  return (
    <div className="added-by">
      {record.added_by ? (
        <Chip what="Added by" name={record.added_by} at={record.created_at} />
      ) : (
        <span className="person-chip">{SAMPLE_DATA}</span>
      )}
      {record.changed_by && (
        <Chip what="Last changed by" name={record.changed_by} at={record.updated_at} />
      )}
    </div>
  )
}

/** The end of a timeline entry's line: who added it. */
export function AddedByShort({ name }: { name: string | null }) {
  return (
    <span className="added-by-short">
      {name && <Initials name={name} size="xs" />}
      {name ?? SAMPLE_DATA}
    </span>
  )
}
