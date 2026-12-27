import { screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Dashboard } from './crm/types'
import { mockApi } from './test/api'
import { NINA } from './test/session'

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
// So is drawing the first screen, which can take longer than the usual 1 second.
const FIRST_SCREEN_TIMEOUT = 5_000

it(
  'mounts the app on #root behind the sign-in gate, opening on the dashboard in the mode chosen last',
  async () => {
    const fetchMock = mockApi({
      'GET /me': NINA,
      'GET /dashboard': emptyDashboard,
      'GET /organizations': [],
      'GET /contacts': [],
    })
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)
    localStorage.setItem('accountable-theme', 'dark')
    // Signed in on this browser before (local mode: there's no Supabase config on the page).
    localStorage.setItem('accountable-session', 'nina-token')

    await import('./main')

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')

    const heading = await screen.findByRole(
      'heading',
      { level: 1, name: /^Good (morning|afternoon|evening)$/ },
      { timeout: FIRST_SCREEN_TIMEOUT },
    )
    expect(root).toContainElement(heading)
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/me', {
      method: 'GET',
      headers: { Authorization: 'Bearer nina-token' },
      body: undefined,
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/dashboard', expect.anything())

    // Coming back to the tab fetches the page's data again, so teammates' changes show.
    const dashboardFetches = () =>
      fetchMock.mock.calls.filter(([url]) => url === '/api/dashboard').length
    const before = dashboardFetches()
    window.dispatchEvent(new Event('visibilitychange'))
    await waitFor(() => expect(dashboardFetches()).toBe(before + 1))
  },
  IMPORT_TIMEOUT,
)
