import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setTeamTimeZone } from '../../lib/clock'
import { renderWithProviders } from '../../test/render'
import type { Activity } from '../types'
import { RecentActivity } from './RecentActivity'

function activity(id: number, overrides: Partial<Activity> = {}): Activity {
  return {
    added_by: null,
    changed_by: null,
    id,
    created_at: '2026-12-01T09:00:00',
    updated_at: '2026-12-01T09:00:00',
    contact_id: null,
    deal_id: null,
    type: 'note',
    description: `Activity ${id}`,
    occurred_at: '2026-12-01T09:00:00',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    contact_name: null,
    deal_name: null,
    ...overrides,
  }
}

const RECENT: Activity[] = [
  activity(1, {
    type: 'stage_change',
    description: 'Moved from Demo to Pilot Planning & Pricing',
    occurred_at: '2026-12-05T12:00:00',
    deal_id: 3,
    deal_name: 'Riverside pilot',
    from_stage: 'demo',
    to_stage: 'pilot_planning_pricing',
  }),
  activity(2, {
    type: 'call',
    description: 'Talked through the pilot',
    occurred_at: '2026-12-04T09:30:00',
    contact_id: 7,
    contact_name: 'Dana Okafor',
  }),
  activity(3, {
    type: 'email',
    description: 'Sent the contract',
    occurred_at: '2026-11-20T10:00:00',
  }),
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 5, 14, 0))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('RecentActivity', () => {
  it('lists the newest activities with their descriptions', () => {
    renderWithProviders(<RecentActivity activities={RECENT} />)

    const section = screen.getByRole('region', { name: 'Recent activity' })
    expect(within(section).getByRole('heading', { name: 'Recent activity' })).toBeInTheDocument()
    expect(within(section).getByText('Latest 10')).toBeInTheDocument()
    const entries = within(section).getAllByRole('listitem')
    expect(entries).toHaveLength(3)
    expect(entries[0]).toHaveTextContent('Moved from Demo to Pilot Planning & Pricing')
    expect(entries[1]).toHaveTextContent('Talked through the pilot')
    expect(entries[2]).toHaveTextContent('Sent the contract')
  })

  it('says when each happened: hours ago, yesterday, then the date', () => {
    renderWithProviders(<RecentActivity activities={RECENT} />)

    const [today, yesterday, older] = screen.getAllByRole('listitem')
    expect(today).toHaveTextContent('Riverside pilot · 2 hours ago')
    expect(yesterday).toHaveTextContent('Dana Okafor · Yesterday')
    expect(older).toHaveTextContent('20 Nov 2026')
  })

  it('links each activity to its deal or contact, and shows the time alone when on neither', () => {
    renderWithProviders(<RecentActivity activities={RECENT} />)

    const [onDeal, onContact, onNeither] = screen.getAllByRole('listitem')
    expect(within(onDeal).getByRole('link', { name: 'Riverside pilot' })).toHaveAttribute(
      'href',
      '/deals/3',
    )
    expect(within(onContact).getByRole('link', { name: 'Dana Okafor' })).toHaveAttribute(
      'href',
      '/contacts/7',
    )
    expect(within(onNeither).queryByRole('link')).not.toBeInTheDocument()
    expect(onNeither).not.toHaveTextContent('·')
  })

  it('ends each line with who added it, or "Sample data"', () => {
    const activities = [
      activity(1, { added_by: 'Sam Okoro', occurred_at: '2026-12-05T12:00:00' }),
      activity(2, { occurred_at: '2026-12-05T11:00:00' }),
    ]
    renderWithProviders(<RecentActivity activities={activities} />)

    const [bySam, sample] = screen.getAllByRole('listitem')
    expect(bySam).toHaveTextContent(/2 hours agoSOSam Okoro$/)
    expect(sample).toHaveTextContent(/3 hours agoSample data$/)
  })

  it("says how long ago on the team's clock", () => {
    // 14:00 on the computer's clock; the team is in Tokyo, where it's later, so the entry is older.
    vi.setSystemTime(new Date('2026-12-05T03:00:00Z'))
    setTeamTimeZone('Asia/Tokyo')
    renderWithProviders(
      <RecentActivity activities={[activity(1, { occurred_at: '2026-12-05T10:00:00' })]} />,
    )
    expect(screen.getByRole('listitem')).toHaveTextContent('2 hours ago')
  })

  it('says "No activity yet" when there is none', () => {
    renderWithProviders(<RecentActivity activities={[]} />)

    const section = screen.getByRole('region', { name: 'Recent activity' })
    expect(within(section).getByText('No activity yet')).toBeInTheDocument()
    expect(within(section).queryByRole('listitem')).not.toBeInTheDocument()
  })
})
