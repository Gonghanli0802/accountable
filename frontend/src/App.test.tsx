import * as Tooltip from '@radix-ui/react-tooltip'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from './App'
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

const greeting = /^Good (morning|afternoon|evening)$/

/** The app's own routes, at an address, the way main.tsx renders them. */
function renderApp(address: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(routes, { initialEntries: [address] })
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={0}>
        <RouterProvider router={router} />
      </Tooltip.Provider>
    </QueryClientProvider>,
  )
  return { user, router }
}

beforeEach(() => {
  mockApi({
    'GET /dashboard': emptyDashboard,
    'GET /organizations': [],
    'GET /contacts': [],
    'GET /deals': [],
  })
})

describe('App', () => {
  it('opens on the dashboard', async () => {
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1, name: greeting })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  })

  it.each([
    ['/organizations', 'Organizations'],
    ['/contacts', 'Contacts'],
    ['/deals', 'Deals'],
    ['/pipeline', 'Pipeline'],
  ])('shows the page for %s', async (address, heading) => {
    renderApp(address)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: heading })).toHaveAttribute('aria-current', 'page')
  })

  it.each(['/organizations/abc', '/contacts/abc', '/deals/abc'])(
    'shows Not found for a record address that cannot be an id: %s',
    async (address) => {
      renderApp(address)
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Not found' }),
      ).toBeInTheDocument()
    },
  )

  it('moves between sections from the rail', async () => {
    const { user, router } = renderApp('/')
    await screen.findByRole('heading', { level: 1, name: greeting })

    await user.click(screen.getByRole('link', { name: 'Organizations' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Organizations' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/organizations')
  })

  it('shows Not found for an unknown address, with a link back to the dashboard', async () => {
    const { user } = renderApp('/nowhere')
    expect(screen.getByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument()
    expect(screen.getByText("There's no page at this address.")).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Back to the dashboard' }))
    expect(await screen.findByRole('heading', { level: 1, name: greeting })).toBeInTheDocument()
  })
})
