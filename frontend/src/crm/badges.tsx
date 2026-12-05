import { Badge } from '../components/Badge'
import { stage, stageInk } from './stages'
import type { ContactStatus, StageKey } from './types'

export function StageBadge({ stage: key }: { stage: StageKey }) {
  return (
    <Badge background={stage(key).color} color={stageInk(key)}>
      {stage(key).name}
    </Badge>
  )
}

const STATUS: Record<ContactStatus, { label: string; background: string; color: string }> = {
  lead: { label: 'Lead', background: 'var(--marigold-tint)', color: 'var(--marigold-dark)' },
  qualified: { label: 'Qualified', background: 'var(--blue-tint)', color: 'var(--blue-dark)' },
  customer: { label: 'Customer', background: 'var(--green-tint)', color: 'var(--green-dark)' },
}

export const STATUS_LABELS: Record<ContactStatus, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  customer: 'Customer',
}

export function StatusBadge({ status }: { status: ContactStatus }) {
  const s = STATUS[status]
  return (
    <Badge background={s.background} color={s.color}>
      {s.label}
    </Badge>
  )
}

export function LateBadge() {
  return <span className="late-badge">Late</span>
}

/** "No organization" or "No contact", in grey italics, where a link was removed by a delete. */
export function Unlinked({ children }: { children: string }) {
  return <span className="unlinked">{children}</span>
}
