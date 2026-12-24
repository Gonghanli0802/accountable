import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MonthRow } from '../months'
import { RevenueChart } from './RevenueChart'

const MONTHS: [string, string, string][] = [
  ['2026-07', 'Jul', 'July 2026'],
  ['2026-08', 'Aug', 'August 2026'],
  ['2026-09', 'Sep', 'September 2026'],
  ['2026-10', 'Oct', 'October 2026'],
  ['2026-11', 'Nov', 'November 2026'],
  ['2026-12', 'Dec', 'December 2026'],
]

function rows(revenues: number[]): MonthRow[] {
  return MONTHS.map(([month, label, longLabel], i) => ({
    month,
    label,
    longLabel,
    revenue: revenues[i],
    won: 0,
    lost: 0,
  }))
}

/** jsdom does no layout, so the chart's container measures zero and draws nothing without this. */
function giveChartsASize() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(560)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(210)
  // Without animation, the chart draws its points and labels straight away.
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('RevenueChart', () => {
  it('has a title and describes every month for screen readers', () => {
    render(<RevenueChart rows={rows([0, 12000, 0, 30000, 40000, 54000])} />)

    const section = screen.getByRole('region', { name: 'Revenue won' })
    expect(within(section).getByRole('heading', { name: 'Revenue won' })).toBeInTheDocument()
    expect(within(section).getByText('Last six months')).toBeInTheDocument()
    expect(
      within(section).getByRole('img', {
        name:
          'Revenue won by month: July 2026 $0 USD, August 2026 $12,000 USD, September 2026 $0 USD, ' +
          'October 2026 $30,000 USD, November 2026 $40,000 USD, December 2026 $54,000 USD',
      }),
    ).toBeInTheDocument()
    expect(screen.queryByText('No deals won in the last six months')).not.toBeInTheDocument()
  })

  it('says so when no deals were won in the six months', () => {
    render(<RevenueChart rows={rows([0, 0, 0, 0, 0, 0])} />)

    expect(screen.getByText('No deals won in the last six months')).toBeInTheDocument()
  })

  it("draws the months and axis title, with this month's figure beside its point", () => {
    giveChartsASize()
    render(<RevenueChart rows={rows([0, 12000, 0, 30000, 40000, 54000])} />)

    expect(screen.getByText('Revenue (USD)')).toBeInTheDocument()
    expect(screen.getByText('Jul')).toBeInTheDocument()
    expect(screen.getByText('Dec')).toBeInTheDocument()
    expect(screen.getByText('$54,000 USD')).toBeInTheDocument()
  })

  it("writes this month's figure when it is below the others too", () => {
    giveChartsASize()
    render(<RevenueChart rows={rows([90000, 80000, 70000, 60000, 50000, 5000])} />)

    expect(screen.getByText('$5,000 USD')).toBeInTheDocument()
  })

  it('writes no figure for this month when nothing was won in it', () => {
    giveChartsASize()
    render(<RevenueChart rows={rows([0, 12000, 0, 30000, 40000, 0])} />)

    expect(screen.queryByText('$40,000 USD')).not.toBeInTheDocument()
    expect(screen.queryByText('$0 USD')).not.toBeInTheDocument()
  })

  it('draws axes up to $40k with no wins', () => {
    giveChartsASize()
    render(<RevenueChart rows={rows([0, 0, 0, 0, 0, 0])} />)

    expect(screen.getByText('$0')).toBeInTheDocument()
    expect(screen.getByText('$40k')).toBeInTheDocument()
    expect(screen.getByText('No deals won in the last six months')).toBeInTheDocument()
  })

  it('shows the exact figure for a month when moving through the chart by keyboard', async () => {
    giveChartsASize()
    const user = userEvent.setup()
    const { container } = render(<RevenueChart rows={rows([0, 12000, 0, 30000, 40000, 54000])} />)

    await user.tab()
    await user.keyboard('{ArrowRight}')

    expect(await within(container).findByText('August 2026')).toBeInTheDocument()
    expect(within(container).getByText('$12,000 USD')).toBeInTheDocument()
  })

  it('shows a month’s figure on a tap, and hides it on a tap elsewhere', async () => {
    giveChartsASize()
    const user = userEvent.setup()
    const { container } = render(
      <>
        <RevenueChart rows={rows([0, 12000, 0, 30000, 40000, 54000])} />
        <p>Elsewhere</p>
      </>,
    )
    const target = container.querySelector('.recharts-wrapper')!
    await user.pointer({ keys: '[TouchA]', target, coords: { clientX: 360, clientY: 100 } })
    expect(await screen.findByText('October 2026')).toBeInTheDocument()

    await user.pointer({ keys: '[TouchA]', target: screen.getByText('Elsewhere') })
    await waitFor(() => expect(screen.queryByText('October 2026')).not.toBeInTheDocument())
  })
})
