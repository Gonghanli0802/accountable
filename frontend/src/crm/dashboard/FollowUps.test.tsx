import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { COULDNT_SAVE } from '../../lib/api'
import { mockApi, reply } from '../../test/api'
import { renderWithProviders } from '../../test/render'
import type { Activity, Dashboard } from '../types'
import { FollowUps } from './FollowUps'

function followUp(id: number, overrides: Partial<Activity> = {}): Activity {
  return {
    added_by: null,
    changed_by: null,
    id,
    created_at: '2026-11-01T09:00:00',
    updated_at: '2026-11-01T09:00:00',
    contact_id: null,
    deal_id: null,
    type: 'call',
    description: `Follow-up ${id}`,
    occurred_at: '2026-11-01T09:00:00',
    follow_up_date: '2026-12-05',
    done: false,
    from_stage: null,
    to_stage: null,
    contact_name: null,
    deal_name: null,
    ...overrides,
  }
}

const GROUPS: Dashboard['follow_ups'] = {
  overdue: [
    followUp(1, {
      description: 'Send the pilot proposal',
      follow_up_date: '2026-11-12',
      deal_id: 3,
      deal_name: 'Riverside pilot',
    }),
    followUp(2, {
      description: 'Call about pricing',
      follow_up_date: '2026-12-01',
      contact_id: 7,
      contact_name: 'Dana Okafor',
    }),
  ],
  today: [followUp(5, { description: 'Book the demo', follow_up_date: '2026-12-05' })],
  coming_up: [],
}

const NONE: Dashboard['follow_ups'] = { overdue: [], today: [], coming_up: [] }

function renderFollowUps(groups: Dashboard['follow_ups'] = GROUPS) {
  return renderWithProviders(<FollowUps groups={groups} />)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('FollowUps', () => {
  it('shows follow-ups in three columns, each with its count', () => {
    renderFollowUps()

    const overdue = screen.getByRole('group', { name: 'Overdue' })
    const today = screen.getByRole('group', { name: 'Today' })
    const comingUp = screen.getByRole('group', { name: 'Coming up' })
    expect(within(overdue).getByRole('heading', { level: 3 })).toHaveTextContent(/^Overdue\s*2$/)
    expect(within(today).getByRole('heading', { level: 3 })).toHaveTextContent(/^Today\s*1$/)
    expect(within(comingUp).getByRole('heading', { level: 3 })).toHaveTextContent(/^Coming up\s*0$/)
    expect(within(overdue).getAllByRole('listitem')).toHaveLength(2)
    expect(within(today).getAllByRole('listitem')).toHaveLength(1)
    expect(within(comingUp).queryAllByRole('listitem')).toHaveLength(0)
  })

  it('shows each follow-up with its description, date and a link to its deal or contact', () => {
    renderFollowUps()

    const [proposal, call] = within(screen.getByRole('group', { name: 'Overdue' })).getAllByRole(
      'listitem',
    )
    expect(proposal).toHaveTextContent('Send the pilot proposal')
    expect(proposal).toHaveTextContent('12 Nov')
    expect(within(proposal).getByRole('link', { name: 'Riverside pilot' })).toHaveAttribute(
      'href',
      '/deals/3',
    )
    expect(call).toHaveTextContent('1 Dec')
    expect(within(call).getByRole('link', { name: 'Dana Okafor' })).toHaveAttribute(
      'href',
      '/contacts/7',
    )
  })

  it('shows no link for a follow-up on neither a deal nor a contact', () => {
    renderFollowUps()

    const demo = within(screen.getByRole('group', { name: 'Today' })).getByRole('listitem')
    expect(demo).toHaveTextContent('Book the demo')
    expect(demo).toHaveTextContent('5 Dec')
    expect(within(demo).queryByRole('link')).not.toBeInTheDocument()
  })

  it('marks a follow-up done when its checkbox is ticked', async () => {
    const fetchMock = mockApi({
      'PATCH /activities/5': () => ({ ...followUp(5), done: true }),
    })
    const { user } = renderFollowUps()

    await user.click(screen.getByRole('checkbox', { name: 'Mark done: Book the demo' }))

    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/activities/5',
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ done: true }) }),
    )
  })

  it('says so when marking a follow-up done fails', async () => {
    mockApi({ 'PATCH /activities/1': reply(500) })
    const { user } = renderFollowUps()

    await user.click(screen.getByRole('checkbox', { name: 'Mark done: Send the pilot proposal' }))

    expect(await screen.findByText(COULDNT_SAVE)).toBeInTheDocument()
  })

  it('says "No follow-ups due" when there are none', () => {
    renderFollowUps(NONE)

    const section = screen.getByRole('region', { name: 'Follow-ups' })
    expect(within(section).getByText('No follow-ups due')).toBeInTheDocument()
    expect(within(section).queryByRole('group')).not.toBeInTheDocument()
  })
})
