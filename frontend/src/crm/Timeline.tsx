import * as Checkbox from '@radix-ui/react-checkbox'
import { ArrowRight, Check, FileText, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button, IconButton } from '../components/Button'
import { formatDate, formatDateTime, todayISO } from '../lib/dates'
import { AddedByShort } from './AddedBy'
import { DeleteRecord } from './DeleteRecord'
import { ActivityForm } from './forms/ActivityForm'
import { useSetDone, useTimeline, type TimelineFor } from './queries'
import { isOverdue } from './rules'
import type { Activity, ActivityType } from './types'

export const ACTIVITY_ICONS: Record<ActivityType, typeof FileText> = {
  note: FileText,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
}

const TYPE_LABELS: Record<ActivityType, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  stage_change: 'Stage change',
}

/** A follow-up's date with a checkbox to mark it done, or not done again. */
export function FollowUpCheck({ activity }: { activity: Activity }) {
  const setDone = useSetDone()
  const today = todayISO()
  const overdue = isOverdue(activity, today)
  const label = activity.done ? 'Mark follow-up not done' : 'Mark follow-up done'
  return (
    <span className={`follow-up${overdue ? ' overdue' : ''}${activity.done ? ' done' : ''}`}>
      <Checkbox.Root
        className="checkbox"
        checked={activity.done}
        aria-label={label}
        title={label}
        disabled={setDone.isPending}
        onCheckedChange={(checked) => setDone.mutate({ id: activity.id, done: checked === true })}
      >
        <Checkbox.Indicator>
          <Check size={13} strokeWidth={3} aria-hidden="true" />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <span>
        Follow up <span className="when num">{formatDate(activity.follow_up_date)}</span>
        {overdue && <span className="late-text"> · Overdue</span>}
        {activity.done && <span className="secondary"> · Done</span>}
      </span>
    </span>
  )
}

type Props = {
  on: TimelineFor
  /** In a contact's timeline, activities logged on their deals link to the deal. */
  showDeals?: boolean
}

/** Newest first, with "Log activity" above it. */
export function Timeline({ on, showDeals }: Props) {
  const timeline = useTimeline(on)
  const [logging, setLogging] = useState(false)
  const [editing, setEditing] = useState<Activity | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)

  return (
    <section className="panel" aria-label="Timeline">
      <div className="panel-head">
        <h2>Timeline</h2>
        <Button variant="primary" icon={<Plus size={16} />} onClick={() => setLogging(true)}>
          Log activity
        </Button>
      </div>
      {timeline.isRefetchError && <p className="caption">Couldn't load the timeline.</p>}
      {timeline.isPending ? (
        <p className="caption">Loading…</p>
      ) : timeline.isLoadingError ? (
        <p className="caption">Couldn't load the timeline.</p>
      ) : timeline.data.length === 0 ? (
        <p className="empty-inline">No activity yet</p>
      ) : (
        <ol className="timeline">
          {timeline.data.map((activity) => {
            const Icon = ACTIVITY_ICONS[activity.type]
            const isStageChange = activity.type === 'stage_change'
            return (
              <li key={activity.id} className="event" data-testid="timeline-entry">
                <div className={`event-icon${isStageChange ? ' stage' : ''}`} aria-hidden="true">
                  <Icon size={14} />
                </div>
                <div>
                  <div className="event-row">
                    <div>
                      <div className="event-text">{activity.description}</div>
                      <div className="event-meta">
                        {TYPE_LABELS[activity.type]} ·{' '}
                        <span className="num">{formatDateTime(activity.occurred_at)}</span>
                        {showDeals && activity.deal_id !== null && activity.deal_name && (
                          <>
                            {' · '}
                            <Link to={`/deals/${activity.deal_id}`}>{activity.deal_name}</Link>
                          </>
                        )}
                        <AddedByShort name={activity.added_by} />
                      </div>
                    </div>
                    <div className="event-actions">
                      <IconButton
                        label="Edit activity"
                        icon={<Pencil size={15} />}
                        onClick={() => setEditing(activity)}
                      />
                      {!isStageChange && (
                        <IconButton
                          label="Delete activity"
                          icon={<Trash2 size={15} />}
                          onClick={() => setDeleting(activity)}
                        />
                      )}
                    </div>
                  </div>
                  {activity.follow_up_date && <FollowUpCheck activity={activity} />}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <ActivityForm open={logging} onOpenChange={setLogging} on={on} />
      <ActivityForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        activity={editing ?? undefined}
      />
      {deleting && (
        <DeleteRecord
          kind="activity"
          id={deleting.id}
          name={deleting.description}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </section>
  )
}
