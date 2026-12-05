import * as Checkbox from '@radix-ui/react-checkbox'
import { Check } from 'lucide-react'
import { Link } from 'react-router'
import { formatShortDate } from '../../lib/dates'
import { useSetDone } from '../queries'
import type { Activity, Dashboard } from '../types'

const GROUPS = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'coming_up', label: 'Coming up' },
] as const

function FollowUpCard({ activity, overdue }: { activity: Activity; overdue: boolean }) {
  const setDone = useSetDone()
  return (
    <li className="task" data-testid="follow-up">
      <Checkbox.Root
        className="checkbox"
        checked={false}
        aria-label={`Mark done: ${activity.description}`}
        disabled={setDone.isPending}
        onCheckedChange={() => setDone.mutate({ id: activity.id, done: true })}
      >
        <Checkbox.Indicator>
          <Check size={13} strokeWidth={3} aria-hidden="true" />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <div className="task-body">
        <div className="t">{activity.description}</div>
        <div className="m">
          {activity.deal_id !== null && activity.deal_name ? (
            <Link to={`/deals/${activity.deal_id}`}>{activity.deal_name}</Link>
          ) : activity.contact_id !== null && activity.contact_name ? (
            <Link to={`/contacts/${activity.contact_id}`}>{activity.contact_name}</Link>
          ) : (
            <span />
          )}
          <span className={`d num${overdue ? ' late-text' : ''}`}>
            {formatShortDate(activity.follow_up_date!)}
          </span>
        </div>
      </div>
    </li>
  )
}

/** Follow-ups not done that are overdue, due today or due in the next 7 days, in three columns. */
export function FollowUps({ groups }: { groups: Dashboard['follow_ups'] }) {
  const none = GROUPS.every((g) => groups[g.key].length === 0)
  return (
    <section className="panel" aria-label="Follow-ups">
      <div className="panel-head">
        <h2>Follow-ups</h2>
        <span className="caption">Overdue and due in the next 7 days</span>
      </div>
      {none ? (
        <p className="empty-inline">No follow-ups due</p>
      ) : (
        <div className="tasks">
          {GROUPS.map((g) => (
            <div
              key={g.key}
              className={`tcol${g.key === 'overdue' ? ' overdue' : ''}`}
              aria-label={g.label}
              role="group"
            >
              <h3>
                {g.label}
                <span className="n num">{groups[g.key].length}</span>
              </h3>
              <ul>
                {groups[g.key].map((a) => (
                  <FollowUpCard key={a.id} activity={a} overdue={g.key === 'overdue'} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
