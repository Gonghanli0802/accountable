import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { setWindowWidth } from '../../test/layout'
import { renderWithProviders } from '../../test/render'
import type { FunnelCount, StageKey } from '../types'
import { Funnel } from './Funnel'

const FUNNEL_STAGES: StageKey[] = [
  'intro_call',
  'follow_up_intro_call',
  'demo',
  'pilot_planning_pricing',
  'pilot_results',
  'procurement_contracting',
  'won',
]

type Row = { reached: number; value?: number; stillHere?: number; lostHere?: number }

function counts(rows: Row[]): FunnelCount[] {
  return rows.map((row, i) => ({
    stage: FUNNEL_STAGES[i],
    reached: row.reached,
    value: row.value ?? 0,
    still_here: row.stillHere ?? 0,
    lost_here: row.lostHere ?? 0,
  }))
}

const SAMPLE = counts([
  { reached: 12, value: 600000, stillHere: 1, lostHere: 0 },
  { reached: 11, value: 550000, stillHere: 1, lostHere: 1 },
  { reached: 9, value: 450000, stillHere: 1, lostHere: 3 },
  { reached: 5, value: 250000, stillHere: 1, lostHere: 0 },
  { reached: 4, value: 200000, stillHere: 1, lostHere: 0 },
  { reached: 3, value: 150000, stillHere: 1, lostHere: 0 },
  { reached: 2, value: 96000 },
])

const EMPTY = counts(FUNNEL_STAGES.map(() => ({ reached: 0 })))

function renderFunnel(funnel: FunnelCount[] = SAMPLE) {
  return renderWithProviders(<Funnel counts={funnel} />, {
    routes: [{ path: '/pipeline', element: <h1>Pipeline page</h1> }],
  })
}

describe('Funnel', () => {
  it('shows a bar for each open stage and Won, with its count and value', () => {
    renderFunnel()

    const funnel = screen.getByRole('region', { name: 'Sales funnel' })
    expect(within(funnel).getByRole('heading', { name: 'Sales funnel' })).toBeInTheDocument()
    const bars = within(funnel).getAllByRole('button', { name: /Open the pipeline\.$/ })
    expect(bars).toHaveLength(7)
    expect(bars[0]).toHaveTextContent('Intro Call')
    expect(bars[0]).toHaveTextContent('12 · $600k USD')
    expect(bars[6]).toHaveTextContent('Won')
    expect(bars[6]).toHaveTextContent('2 · $96k USD')
  })

  it('names each bar with the deals still there, moved on and lost there', () => {
    renderFunnel()

    expect(
      screen.getByRole('button', {
        name: 'Demo: 1 deal still here, 5 moved on, 3 lost here. Open the pipeline.',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Won: 2 deals won. Open the pipeline.' }),
    ).toBeInTheDocument()
  })

  it('puts a chip between bars with the share that moved on and the deals lost', () => {
    renderFunnel()

    const chips = screen.getAllByTestId('funnel-chip')
    expect(chips).toHaveLength(6)
    expect(chips[0]).toHaveTextContent('↓ 92% moved on')
    expect(chips[0]).not.toHaveTextContent('lost')
    expect(chips[1]).toHaveTextContent('↓ 82% moved on · 1 lost')
  })

  it('marks the biggest drop, and only that one', () => {
    renderFunnel()

    expect(screen.getAllByText('biggest drop')).toHaveLength(1)
    expect(screen.getAllByTestId('funnel-chip')[2]).toHaveTextContent(
      '↓ 56% moved on · 3 lost' + 'biggest drop',
    )
  })

  it('shows how many deals are still there, moved on and were lost when hovering a bar', async () => {
    const { user } = renderFunnel()

    await user.hover(screen.getByRole('button', { name: /^Intro Call:/ }))

    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent('Intro Call')
    expect(tooltip).toHaveTextContent('12 deals reached this stage')
    expect(tooltip).toHaveTextContent('1 still here')
    expect(tooltip).toHaveTextContent('11 moved on')
    expect(tooltip).toHaveTextContent('0 lost here')
  })

  it('shows only the deals that reached Won when hovering its bar', async () => {
    const { user } = renderFunnel()

    await user.hover(screen.getByRole('button', { name: /^Won:/ }))

    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip).toHaveTextContent('2 deals reached this stage')
    expect(tooltip).not.toHaveTextContent('moved on')
  })

  it('opens the pipeline when a bar is clicked', async () => {
    const { user, router } = renderFunnel()

    await user.click(screen.getByRole('button', { name: /^Demo:/ }))

    expect(await screen.findByRole('heading', { name: 'Pipeline page' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/pipeline')
  })

  it('opens the pipeline with Enter too', async () => {
    const { user } = renderFunnel()
    screen.getByRole('button', { name: /^Demo:/ }).focus()
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Pipeline page' })).toBeInTheDocument()
  })

  it('shows a bar’s details on a tap, with a link that opens the pipeline', async () => {
    const { user, router } = renderFunnel()

    await user.pointer({ keys: '[TouchA]', target: screen.getByRole('button', { name: /^Demo:/ }) })
    const details = screen.getByRole('dialog', { name: 'Demo' })
    expect(details).toHaveTextContent('9 deals reached this stage')
    expect(details).toHaveTextContent('1 still here5 moved on3 lost here')
    expect(router.state.location.pathname).toBe('/')

    await user.click(within(details).getByRole('link', { name: 'Open the pipeline' }))
    expect(await screen.findByRole('heading', { name: 'Pipeline page' })).toBeInTheDocument()
  })

  it.each([
    [1440, '40%'],
    [820, '65%'],
    [375, '65%'],
  ])('draws a bar for no deals at %ipx %s wide', (width, narrowest) => {
    setWindowWidth(width)
    renderFunnel(EMPTY)
    expect(screen.getAllByTestId('funnel-bar')[0]).toHaveStyle({ width: narrowest })
  })

  it('shows empty bars with no shares and no biggest drop when there are no deals', () => {
    renderFunnel(EMPTY)

    const bars = screen.getAllByRole('button', { name: /Open the pipeline\.$/ })
    expect(bars).toHaveLength(7)
    expect(bars[0]).toHaveTextContent('0 · $0 USD')
    expect(
      screen.getByRole('button', {
        name: 'Intro Call: 0 deals still here, 0 moved on, 0 lost here. Open the pipeline.',
      }),
    ).toBeInTheDocument()
    for (const chip of screen.getAllByTestId('funnel-chip')) {
      expect(chip).toHaveTextContent('')
    }
    expect(screen.queryByText('biggest drop')).not.toBeInTheDocument()
  })

  it('says "deal" for a single deal', () => {
    renderFunnel(
      counts([
        { reached: 1, stillHere: 1 },
        { reached: 0 },
        { reached: 0 },
        { reached: 0 },
        { reached: 0 },
        { reached: 0 },
        { reached: 1 },
      ]),
    )

    expect(
      screen.getByRole('button', {
        name: 'Intro Call: 1 deal still here, 0 moved on, 0 lost here. Open the pipeline.',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Won: 1 deal won. Open the pipeline.' }),
    ).toBeInTheDocument()
  })
})
