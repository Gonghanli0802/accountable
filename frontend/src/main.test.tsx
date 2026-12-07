import { screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Dashboard } from './crm/types'
import { mockApi } from './test/api'

const emptyDashboard: Dashboard = {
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
  months: [],
  funnel: [],
  follow_ups: { overdue: [], today: [], coming_up: [] },
  recent: [],
}

// Importing main loads the whole app (charts, fonts and all), which is slow on a busy machine.
const IMPORT_TIMEOUT = 30_000

it(
  'mounts the app on #root, opening on the dashboard in the mode chosen last',
  async () => {
    const fetchMock = mockApi({
      'GET /dashboard': emptyDashboard,
      'GET /organizations': [],
      'GET /contacts': [],
    })
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)
    localStorage.setItem('accountable-theme', 'dark')

    await import('./main')

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /^Good (morning|afternoon|evening)$/,
    })
    expect(root).toContainElement(heading)
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/dashboard', expect.anything())
  },
  IMPORT_TIMEOUT,
)
