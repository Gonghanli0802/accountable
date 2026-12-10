import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COULDNT_LOAD } from '../../lib/api'
import { mockApi, reply } from '../../test/api'
import { setTeamTimeZone } from '../../lib/clock'
import { renderWithProviders } from '../../test/render'
import type { Activity, Dashboard as DashboardData, FunnelCount, StageKey } from '../types'
import { Dashboard } from './Dashboard'

const FUNNEL_STAGES: StageKey[] = [
  'intro_call',
  'follow_up_intro_call',
  'demo',
  'pilot_planning_pricing',
  'pilot_results',
  'procurement_contracting',
  'won',
]

function funnel(reached: number[]): FunnelCount[] {
  return FUNNEL_STAGES.map((stage, i) => ({
    stage,
    reached: reached[i],
    value: reached[i] * 50000,
    still_here: 1,
    lost_here: 0,
  }))
}

function activity(id: number, overrides: Partial<Activity> = {}): Activity {
  return {
    added_by: null,
    changed_by: null,
    id,
    created_at: '2026-12-01T09:00:00',
    updated_at: '2026-12-01T09:00:00',
    contact_id: null,
    deal_id: 3,
    type: 'call',
    description: `Activity ${id}`,
    occurred_at: '2026-12-01T09:00:00',
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    contact_name: null,
    deal_name: 'Riverside pilot',
    ...overrides,
  }
}

const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']

const BOOK_DEMO = activity(5, { description: 'Book the demo', follow_up_date: '2026-12-05' })

const FULL: DashboardData = {
  today: '2026-12-05',
  figures: {
    revenue_won_this_month: 54000,
    revenue_won_last_month: 40000,
    open_pipeline: 512500,
    open_deal_count: 9,
    expected_revenue: 143250,
    overdue_follow_ups: 1,
    oldest_overdue: '2026-11-12',
  },
  months: MONTHS.map((month, i) => ({
    month,
    revenue_won: i * 10000,
    deals_won: i % 3,
    deals_lost: i % 2,
  })),
  funnel: funnel([12, 11, 9, 5, 4, 3, 2]),
  follow_ups: {
    overdue: [
      activity(4, { description: 'Send the pilot proposal', follow_up_date: '2026-11-12' }),
    ],
    today: [BOOK_DEMO],
    coming_up: [],
  },
  recent: [
    activity(8, { description: 'Talked through the pilot', occurred_at: '2026-12-05T08:00:00' }),
  ],
}

const EMPTY: DashboardData = {
  today: '2026-12-05',
  figures: {
    revenue_won_this_month: 0,
    revenue_won_last_month: 0,
    open_pipeline: 0,
    open_deal_count: 0,
    expected_revenue: 0,
    overdue_follow_ups: 0,
    oldest_overdue: null,
  },
  months: MONTHS.map((month) => ({ month, revenue_won: 0, deals_won: 0, deals_lost: 0 })),
  funnel: funnel([0, 0, 0, 0, 0, 0, 0]),
  follow_ups: { overdue: [], today: [], coming_up: [] },
  recent: [],
}

const WELCOME = 'Nothing here yet. Start with the organizations you sell to, and the rest follows.'

function at(hour: number) {
  vi.setSystemTime(new Date(2026, 11, 5, hour, 0))
}

beforeEach(() => {
  // Only the clock is fake, so React Query and user events keep their real timers.
  vi.useFakeTimers({ toFake: ['Date'] })
  at(10)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Dashboard', () => {
  it.each([
    [9, 'Good morning'],
    [14, 'Good afternoon'],
    [19, 'Good evening'],
  ])('greets the user at %i:00 with "%s" and today\'s date', async (hour, greeting) => {
    at(hour)
    mockApi({ 'GET /dashboard': FULL })
    renderWithProviders(<Dashboard />)

    expect(screen.getByRole('heading', { level: 1, name: greeting })).toBeInTheDocument()
    expect(screen.getByText('Saturday, 5 December 2026')).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Figures' })).toBeInTheDocument()
  })

  it("greets and dates the day on the team's clock, not the computer's", async () => {
    // 04:30 on Sunday in UTC is still Saturday evening in Toronto.
    vi.setSystemTime(new Date('2026-12-06T04:30:00Z'))
    setTeamTimeZone('America/Toronto')
    mockApi({ 'GET /dashboard': FULL })
    renderWithProviders(<Dashboard />)

    expect(screen.getByRole('heading', { level: 1, name: 'Good evening' })).toBeInTheDocument()
    expect(screen.getByText('Saturday, 5 December 2026')).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Figures' })).toBeInTheDocument()
  })

  it('says it is loading until the dashboard arrives', async () => {
    mockApi({ 'GET /dashboard': FULL })
    renderWithProviders(<Dashboard />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(await screen.findByRole('region', { name: 'Figures' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows every part of the dashboard from one request', async () => {
    const fetchMock = mockApi({ 'GET /dashboard': FULL })
    renderWithProviders(<Dashboard />)

    const figures = await screen.findByRole('region', { name: 'Figures' })
    expect(within(figures).getByText('$54,000')).toBeInTheDocument()
    expect(within(figures).getByText('↑ $14,000 USD')).toBeInTheDocument()
    expect(within(figures).getByText('Oldest from 12 Nov')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Sales funnel' })).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /^Revenue won by month: July 2026 \$0 USD/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /^Deals won and lost by month: July 2026 0 won, 0 lost/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Overdue' })).toHaveTextContent(
      'Send the pilot proposal',
    )
    const recent = screen.getByRole('region', { name: 'Recent activity' })
    expect(recent).toHaveTextContent('Talked through the pilot')
    expect(recent).toHaveTextContent('Riverside pilot · 2 hours ago')
    expect(screen.queryByText(WELCOME)).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('says it could not load when the request fails', async () => {
    mockApi({ 'GET /dashboard': reply(500) })
    renderWithProviders(<Dashboard />)

    expect(await screen.findByRole('alert')).toHaveTextContent(COULDNT_LOAD)
    expect(screen.queryByRole('region', { name: 'Figures' })).not.toBeInTheDocument()
  })

  it('welcomes a new user, with every part showing its empty state', async () => {
    mockApi({ 'GET /dashboard': EMPTY })
    renderWithProviders(<Dashboard />)

    expect(await screen.findByText(WELCOME)).toBeInTheDocument()
    const figures = screen.getByRole('region', { name: 'Figures' })
    expect(within(figures).getAllByText('$0')).toHaveLength(3)
    expect(within(figures).getByText('Nothing overdue')).toBeInTheDocument()
    expect(screen.getByText('No deals won in the last six months')).toBeInTheDocument()
    expect(screen.getByText('No deals won or lost in the last six months')).toBeInTheDocument()
    expect(screen.queryByText('biggest drop')).not.toBeInTheDocument()
    expect(screen.getByText('No follow-ups due')).toBeInTheDocument()
    expect(screen.getByText('No activity yet')).toBeInTheDocument()
  })

  it('opens the organization form from the welcome', async () => {
    mockApi({ 'GET /dashboard': EMPTY })
    const { user } = renderWithProviders(<Dashboard />)

    await user.click(await screen.findByRole('button', { name: 'Add organization' }))

    expect(await screen.findByRole('dialog', { name: 'Add organization' })).toBeInTheDocument()
  })

  it('does not welcome the user once there are open deals, even with no activity', async () => {
    mockApi({ 'GET /dashboard': { ...EMPTY, figures: { ...EMPTY.figures, open_deal_count: 2 } } })
    renderWithProviders(<Dashboard />)

    expect(await screen.findByText('No activity yet')).toBeInTheDocument()
    expect(screen.queryByText(WELCOME)).not.toBeInTheDocument()
  })

  it('does not welcome the user once deals have been recorded, even with none open', async () => {
    mockApi({ 'GET /dashboard': { ...EMPTY, funnel: funnel([1, 1, 1, 1, 1, 1, 1]) } })
    renderWithProviders(<Dashboard />)

    expect(await screen.findByText('No activity yet')).toBeInTheDocument()
    expect(screen.queryByText(WELCOME)).not.toBeInTheDocument()
  })

  it('opens the deal form from the page header', async () => {
    mockApi({ 'GET /dashboard': FULL, 'GET /organizations': [], 'GET /contacts': [] })
    const { user } = renderWithProviders(<Dashboard />)
    await screen.findByRole('region', { name: 'Figures' })

    await user.click(screen.getByRole('button', { name: 'Add deal' }))

    expect(await screen.findByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
  })

  it('takes a follow-up off the list once it is marked done', async () => {
    let dashboard = FULL
    mockApi({
      'GET /dashboard': () => dashboard,
      'PATCH /activities/5': () => {
        dashboard = { ...FULL, follow_ups: { ...FULL.follow_ups, today: [] } }
        return { ...BOOK_DEMO, done: true }
      },
    })
    const { user } = renderWithProviders(<Dashboard />)

    await user.click(await screen.findByRole('checkbox', { name: 'Mark done: Book the demo' }))

    expect(await screen.findByText('Follow-up marked done')).toBeInTheDocument()
    await vi.waitFor(() => expect(screen.queryByText('Book the demo')).not.toBeInTheDocument())
    expect(screen.getByRole('group', { name: 'Today' })).toHaveTextContent(/^Today\s*0$/)
  })

  it("names last month from the computer's date when the reply leaves out today", async () => {
    const withoutToday: Partial<DashboardData> = { ...FULL }
    delete withoutToday.today
    vi.setSystemTime(new Date(2026, 9, 15, 10, 0))
    mockApi({ 'GET /dashboard': withoutToday })
    renderWithProviders(<Dashboard />)

    const figures = await screen.findByRole('region', { name: 'Figures' })
    expect(figures).toHaveTextContent('on September')
  })
})
