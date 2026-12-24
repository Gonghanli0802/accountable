import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MonthRow } from '../months'
import { WonLostChart } from './WonLostChart'

const MONTHS: [string, string, string][] = [
  ['2026-07', 'Jul', 'July 2026'],
  ['2026-08', 'Aug', 'August 2026'],
  ['2026-09', 'Sep', 'September 2026'],
  ['2026-10', 'Oct', 'October 2026'],
  ['2026-11', 'Nov', 'November 2026'],
  ['2026-12', 'Dec', 'December 2026'],
]

/** One [won, lost] pair for each of the six months, oldest first. */
function rows(counts: [number, number][]): MonthRow[] {
  return MONTHS.map(([month, label, longLabel], i) => ({
    month,
    label,
    longLabel,
    revenue: 0,
    won: counts[i][0],
    lost: counts[i][1],
  }))
}

const SOME: [number, number][] = [
  [0, 0],
  [1, 0],
  [0, 1],
  [2, 1],
  [1, 2],
  [3, 0],
]
const NONE: [number, number][] = MONTHS.map(() => [0, 0])

/** jsdom does no layout, so the chart's container measures zero and draws nothing without this. */
function giveChartsASize() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(560)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(190)
  // Without animation, the chart draws its bars straight away.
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

describe('WonLostChart', () => {
  it('has a title and describes every month for screen readers', () => {
    render(<WonLostChart rows={rows(SOME)} />)

    const section = screen.getByRole('region', { name: 'Deals won and lost' })
    expect(within(section).getByRole('heading', { name: 'Deals won and lost' })).toBeInTheDocument()
    expect(
      within(section).getByRole('img', {
        name:
          'Deals won and lost by month: July 2026 0 won, 0 lost; August 2026 1 won, 0 lost; ' +
          'September 2026 0 won, 1 lost; October 2026 2 won, 1 lost; November 2026 1 won, 2 lost; ' +
          'December 2026 3 won, 0 lost',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('No deals won or lost in the last six months'),
    ).not.toBeInTheDocument()
  })

  it('says so when no deals were won or lost in the six months', () => {
    render(<WonLostChart rows={rows(NONE)} />)

    expect(screen.getByText('No deals won or lost in the last six months')).toBeInTheDocument()
  })

  it('draws the months with the Y axis titled "Deals"', () => {
    giveChartsASize()
    render(<WonLostChart rows={rows(SOME)} />)

    expect(screen.getByText('Deals')).toBeInTheDocument()
    expect(screen.getByText('Jul')).toBeInTheDocument()
    expect(screen.getByText('Dec')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('draws the axes up to 2 deals when none were won or lost', () => {
    giveChartsASize()
    render(<WonLostChart rows={rows(NONE)} />)

    expect(screen.getByText('Deals')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('shows the exact counts for a month when moving through the chart by keyboard', async () => {
    giveChartsASize()
    const user = userEvent.setup()
    const { container } = render(<WonLostChart rows={rows(SOME)} />)

    await user.tab()
    await user.keyboard('{ArrowRight}')

    expect(await within(container).findByText('August 2026')).toBeInTheDocument()
    expect(within(container).getByText('1 won · 0 lost')).toBeInTheDocument()
  })

  it('shows a month’s figure on a tap, and hides it on a tap elsewhere', async () => {
    giveChartsASize()
    const user = userEvent.setup()
    const { container } = render(
      <>
        <WonLostChart rows={rows(SOME)} />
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
