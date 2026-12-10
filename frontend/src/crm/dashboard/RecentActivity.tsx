import { Link } from 'react-router'
import * as clock from '../../lib/clock'
import { whenLabel } from '../../lib/dates'
import { AddedByShort } from '../AddedBy'
import { ACTIVITY_ICONS } from '../Timeline'
import type { Activity } from '../types'

/** The 10 newest activities of every type, stage changes included. */
export function RecentActivity({ activities }: { activities: Activity[] }) {
  const now = clock.now()
  return (
    <section className="panel" aria-label="Recent activity">
      <div className="panel-head">
        <h2>Recent activity</h2>
        <span className="caption">Latest 10</span>
      </div>
      {activities.length === 0 ? (
        <p className="empty-inline">No activity yet</p>
      ) : (
        <ol className="timeline">
          {activities.map((a) => {
            const Icon = ACTIVITY_ICONS[a.type]
            return (
              <li key={a.id} className="event" data-testid="recent-entry">
                <div
                  className={`event-icon${a.type === 'stage_change' ? ' stage' : ''}`}
                  aria-hidden="true"
                >
                  <Icon size={14} />
                </div>
                <div>
                  <div className="event-text">{a.description}</div>
                  <div className="event-meta">
                    {a.deal_id !== null && a.deal_name ? (
                      <Link to={`/deals/${a.deal_id}`}>{a.deal_name}</Link>
                    ) : a.contact_id !== null && a.contact_name ? (
                      <Link to={`/contacts/${a.contact_id}`}>{a.contact_name}</Link>
                    ) : null}
                    {(a.deal_name || a.contact_name) && ' · '}
                    {whenLabel(a.occurred_at, now)}
                    <AddedByShort name={a.added_by} />
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
